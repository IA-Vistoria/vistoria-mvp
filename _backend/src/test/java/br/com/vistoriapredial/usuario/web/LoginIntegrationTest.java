package br.com.vistoriapredial.usuario.web;

import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:login-contract;MODE=Oracle;DB_CLOSE_DELAY=-1")
@AutoConfigureMockMvc
class LoginIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired UsuarioRepository users;
    @Autowired PasswordEncoder passwords;

    Usuario local() {
        return users.saveAndFlush(new Usuario("Conta local", UUID.randomUUID() + "@example.test",
                passwords.encode("SenhaDeTeste123!"), PerfilEnum.ROLE_CLIENTE));
    }

    ResultActions login(String email, String password) throws Exception {
        return mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsBytes(Map.of("email", email, "senha", password))));
    }

    @Test
    void contaLocalRecebeDadosPersistidosEJwtUsavel() throws Exception {
        var user = local();
        var response = login(user.getEmail(), "SenhaDeTeste123!").andExpect(status().isOk())
                .andExpect(jsonPath("$.usuarioId").value(user.getId()))
                .andExpect(jsonPath("$.nome").value("Conta local"))
                .andExpect(jsonPath("$.perfil").value("ROLE_CLIENTE"))
                .andExpect(jsonPath("$.tipo").value("Bearer"))
                .andExpect(jsonPath("$.senha").doesNotExist()).andReturn().getResponse();
        var token = mapper.readTree(response.getContentAsString()).get("token").asText();
        mvc.perform(get("/api/vistorias/minhas").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk()).andExpect(jsonPath("$.content").isEmpty());
        assertThat(users.findById(user.getId()).orElseThrow().getSenha()).isEqualTo(user.getSenha());
    }

    @Test
    void espacosNasPontasDoEmailSaoIgnoradosNoLogin() throws Exception {
        var user = local();
        login("  " + user.getEmail() + "  ", "SenhaDeTeste123!").andExpect(status().isOk())
                .andExpect(jsonPath("$.usuarioId").value(user.getId()));
    }

    @Test
    void contaAntigaComMaiusculasEntraComEmailEmMinusculas() throws Exception {
        String sufixo = UUID.randomUUID().toString();
        var antiga = users.saveAndFlush(new Usuario("Conta antiga", "Fulano." + sufixo + "@Gmail.com",
                passwords.encode("SenhaDeTeste123!"), PerfilEnum.ROLE_CLIENTE));
        var response = login("fulano." + sufixo + "@gmail.com", "SenhaDeTeste123!").andExpect(status().isOk())
                .andExpect(jsonPath("$.usuarioId").value(antiga.getId())).andReturn().getResponse();
        var token = mapper.readTree(response.getContentAsString()).get("token").asText();
        mvc.perform(get("/api/vistorias/minhas").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());
    }

    @Test
    void duasContasAntigasEquivalentesSoEntramPeloEmailExato() throws Exception {
        String sufixo = UUID.randomUUID().toString();
        var maiuscula = users.saveAndFlush(new Usuario("Maiúscula", "A." + sufixo + "@x.com",
                passwords.encode("SenhaDeTeste123!"), PerfilEnum.ROLE_CLIENTE));
        users.saveAndFlush(new Usuario("Domínio", "a." + sufixo + "@X.com",
                passwords.encode("SenhaDeTeste123!"), PerfilEnum.ROLE_CLIENTE));
        login("a." + sufixo + "@x.com", "SenhaDeTeste123!").andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("Credenciais inválidas"))
                .andExpect(jsonPath("$.token").doesNotExist());
        login("A." + sufixo + "@x.com", "SenhaDeTeste123!").andExpect(status().isOk())
                .andExpect(jsonPath("$.usuarioId").value(maiuscula.getId()));
    }

    @Test
    void senhaIncorretaRetorna401SemToken() throws Exception {
        var user = local();
        login(user.getEmail(), "SenhaIncorreta123!").andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("Credenciais inválidas"))
                .andExpect(jsonPath("$.token").doesNotExist());
    }

    @Test
    void contaAusenteRetornaMesmoErro401() throws Exception {
        login(UUID.randomUUID() + "@example.test", "SenhaDeTeste123!").andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("Credenciais inválidas"))
                .andExpect(jsonPath("$.token").doesNotExist());
    }

    @Test
    void contaGoogleExclusivaNaoAceitaSenhaLocal() throws Exception {
        var user = users.saveAndFlush(Usuario.criarViaGoogle("Google", UUID.randomUUID() + "@example.test"));
        login(user.getEmail(), "SenhaDeTeste123!").andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("Credenciais inválidas"))
                .andExpect(jsonPath("$.token").doesNotExist());
        assertThat(users.findById(user.getId()).orElseThrow().getSenha()).isNull();
    }

    @Test
    void dtoInvalidoRetorna422() throws Exception {
        login("email-invalido", "").andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errors[0].pointer").value("#/email"))
                .andExpect(jsonPath("$.errors[1].pointer").value("#/senha"));
    }

    @Test
    void jsonMalformadoRetorna400Seguro() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content("{"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("O corpo da requisição contém JSON inválido ou incompatível."));
    }
}
