package br.com.vistoriapredial.usuario.web;

import br.com.vistoriapredial.config.security.JwtService;
import br.com.vistoriapredial.usuario.domain.AuthProviderEnum;
import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:usuario-test;MODE=Oracle;DB_CLOSE_DELAY=-1")
@AutoConfigureMockMvc
class UsuarioIntegrationTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private ObjectMapper mapper;

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private org.springframework.security.crypto.password.PasswordEncoder passwordEncoder;

    private Usuario criarUsuario(String nome, AuthProviderEnum provider) {
        return criarUsuario(nome, provider, "senhaPadrao123");
    }

    private Usuario criarUsuario(String nome, AuthProviderEnum provider, String senhaAberta) {
        String email = "user-" + UUID.randomUUID() + "@example.test";
        if (provider == AuthProviderEnum.GOOGLE) {
            return usuarioRepository.saveAndFlush(Usuario.criarViaGoogle(nome, email));
        }
        return usuarioRepository.saveAndFlush(new Usuario(nome, email, passwordEncoder.encode(senhaAberta), PerfilEnum.ROLE_CLIENTE));
    }

    private String bearer(Usuario usuario) {
        return "Bearer " + jwtService.generateToken(usuario.getEmail(), usuario.getId(), usuario.getPerfil().name());
    }

    @Test
    void getMeRetorna401SemToken() throws Exception {
        mvc.perform(get("/api/usuarios/me"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void getMeRetornaDadosDoUsuarioAutenticadoComSucesso() throws Exception {
        Usuario usuario = criarUsuario("Carlos Eduardo", AuthProviderEnum.LOCAL);

        mvc.perform(get("/api/usuarios/me")
                        .header("Authorization", bearer(usuario)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(usuario.getId()))
                .andExpect(jsonPath("$.nome").value("Carlos Eduardo"))
                .andExpect(jsonPath("$.email").value(usuario.getEmail()))
                .andExpect(jsonPath("$.provedorLogin").value("LOCAL"))
                .andExpect(jsonPath("$.criadoEm").exists());
    }

    @Test
    void getMeRetornaProvedorGoogleParaContaGoogle() throws Exception {
        Usuario usuario = criarUsuario("Mariana Google", AuthProviderEnum.GOOGLE);

        mvc.perform(get("/api/usuarios/me")
                        .header("Authorization", bearer(usuario)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.provedorLogin").value("GOOGLE"));
    }

    @Test
    void putMeRetorna401SemToken() throws Exception {
        mvc.perform(put("/api/usuarios/me")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("nome", "Novo Nome"))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void putMeAtualizaNomeComSucessoRetornando200() throws Exception {
        Usuario usuario = criarUsuario("Nome Antigo", AuthProviderEnum.LOCAL);

        mvc.perform(put("/api/usuarios/me")
                        .header("Authorization", bearer(usuario))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("nome", "  Nome Atualizado  "))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(usuario.getId()))
                .andExpect(jsonPath("$.nome").value("Nome Atualizado"))
                .andExpect(jsonPath("$.email").value(usuario.getEmail()));

        Usuario noBanco = usuarioRepository.findById(usuario.getId()).orElseThrow();
        assertThat(noBanco.getNome()).isEqualTo("Nome Atualizado");
    }

    @Test
    void putMeRetorna422QuandoNomeEmBrancoOuCurto() throws Exception {
        Usuario usuario = criarUsuario("Teste Silva", AuthProviderEnum.LOCAL);

        // Nome em branco
        mvc.perform(put("/api/usuarios/me")
                        .header("Authorization", bearer(usuario))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("nome", "   "))))
                .andExpect(status().isUnprocessableEntity());

        // Nome com apenas 1 caractere
        mvc.perform(put("/api/usuarios/me")
                        .header("Authorization", bearer(usuario))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("nome", "A"))))
                .andExpect(status().isUnprocessableEntity());

        // Nome acima de 150 caracteres
        mvc.perform(put("/api/usuarios/me")
                        .header("Authorization", bearer(usuario))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("nome", "A".repeat(151)))))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void trocarSenhaComSucessoGeraNovoTokenEInvalidaAntigo() throws Exception {
        Usuario usuario = criarUsuario("Carlos Troca", AuthProviderEnum.LOCAL, "senhaAtual123");
        String tokenAntigo = jwtService.generateToken(usuario.getEmail(), usuario.getId(), usuario.getPerfil().name(), usuario.getAuthVersion());

        String responseBody = mvc.perform(put("/api/usuarios/me/senha")
                        .header("Authorization", "Bearer " + tokenAntigo)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of(
                                "senhaAtual", "senhaAtual123",
                                "novaSenha", "novaSenhaSegura456"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").exists())
                .andReturn().getResponse().getContentAsString();

        String novoToken = mapper.readTree(responseBody).get("token").asText();
        assertThat(novoToken).isNotBlank();

        // Novo token funciona perfeitamente
        mvc.perform(get("/api/usuarios/me")
                        .header("Authorization", "Bearer " + novoToken))
                .andExpect(status().isOk());

        // Token antigo agora é recusado com 401 porque authVersion foi incrementada
        mvc.perform(get("/api/usuarios/me")
                        .header("Authorization", "Bearer " + tokenAntigo))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void trocarSenhaComSenhaAtualErradaRetorna422ComPonteiroSemMudarAuthVersion() throws Exception {
        Usuario usuario = criarUsuario("Ana Paula", AuthProviderEnum.LOCAL, "senhaCerta123");
        Long authVersionAntes = usuario.getAuthVersion();

        mvc.perform(put("/api/usuarios/me/senha")
                        .header("Authorization", bearer(usuario))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of(
                                "senhaAtual", "senhaIncorreta123",
                                "novaSenha", "novaSenhaSegura456"
                        ))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errors[0].pointer").value("#/senhaAtual"))
                .andExpect(jsonPath("$.errors[0].detail").value("Senha atual incorreta."));

        Usuario noBanco = usuarioRepository.findById(usuario.getId()).orElseThrow();
        assertThat(noBanco.getAuthVersion()).isEqualTo(authVersionAntes);
    }

    @Test
    void trocarSenhaComNovaSenhaIgualAtualRetorna422ComPonteiro() throws Exception {
        Usuario usuario = criarUsuario("Lucas Rocha", AuthProviderEnum.LOCAL, "mesmaSenha123");

        mvc.perform(put("/api/usuarios/me/senha")
                        .header("Authorization", bearer(usuario))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of(
                                "senhaAtual", "mesmaSenha123",
                                "novaSenha", "mesmaSenha123"
                        ))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errors[0].pointer").value("#/novaSenha"))
                .andExpect(jsonPath("$.errors[0].detail").value("A nova senha deve ser diferente da atual."));
    }

    @Test
    void trocarSenhaComNovaSenhaCurtaRetorna422() throws Exception {
        Usuario usuario = criarUsuario("Bia Curta", AuthProviderEnum.LOCAL, "senhaValida123");

        mvc.perform(put("/api/usuarios/me/senha")
                        .header("Authorization", bearer(usuario))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of(
                                "senhaAtual", "senhaValida123",
                                "novaSenha", "123"
                        ))))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void trocarSenhaEmContaGoogleRetorna409() throws Exception {
        Usuario usuario = criarUsuario("Google User", AuthProviderEnum.GOOGLE);

        mvc.perform(put("/api/usuarios/me/senha")
                        .header("Authorization", bearer(usuario))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of(
                                "senhaAtual", "qualquercoisa",
                                "novaSenha", "novaSenhaSegura456"
                        ))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("urn:vistoria:problem:password-not-applicable"));
    }
}
