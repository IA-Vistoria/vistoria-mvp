package br.com.vistoriapredial.config.security;

import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"spring.datasource.url=jdbc:h2:mem:security-contract;MODE=Oracle;DB_CLOSE_DELAY=-1",
        "app.cors.allowed-origins=https://vistoria-app.com"})
@AutoConfigureMockMvc
@ExtendWith(OutputCaptureExtension.class)
class AuthSecurityIntegrationTest {
    static final String ORIGIN = "https://vistoria-app.com";
    static final String PATH = "/api/vistorias/minhas";
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired UsuarioRepository users;
    @Autowired JwtService jwt;
    @Value("${jwt.secret}") String secret;

    Usuario user(PerfilEnum role) {
        return users.saveAndFlush(new Usuario("Conta segurança", UUID.randomUUID() + "@example.test", "hash-de-fixture", role));
    }
    String token(Usuario user) {
        return jwt.generateToken(user.getEmail(), user.getId(), user.getPerfil().name());
    }
    ResultActions protectedGet(String token) throws Exception {
        return mvc.perform(get(PATH).header(HttpHeaders.AUTHORIZATION, "Bearer " + token));
    }
    ResultActions unauthorized(ResultActions result) throws Exception {
        return result.andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.type").value("urn:vistoria:problem:unauthorized"))
                .andExpect(jsonPath("$.title").value("Não autenticado"))
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.detail").value("Autenticação necessária para acessar este recurso."))
                .andExpect(jsonPath("$.instance").value(PATH));
    }

    @Test
    void semJwtRecebe401Rfc9457() throws Exception {
        unauthorized(mvc.perform(get(PATH)));
    }

    @ParameterizedTest
    @ValueSource(strings = {"invalid-token-sensitive-fixture", "not.a.jwt"})
    void jwtMalformadoRecebe401Seguro(String token) throws Exception {
        var response = unauthorized(protectedGet(token)).andReturn().getResponse();
        assertThat(response.getContentAsString()).doesNotContain(token, secret);
    }

    @Test
    void assinaturaDeOutraChaveRecebe401() throws Exception {
        var user = user(PerfilEnum.ROLE_CLIENTE);
        var wrongSigner = new JwtService("chave-isolada-diferente-com-mais-de-32-bytes", 60000);
        unauthorized(protectedGet(wrongSigner.generateToken(user.getEmail(), user.getId(), "ROLE_CLIENTE")));
    }

    @Test
    void jwtExpiradoDeVerdadeRecebe401() throws Exception {
        var user = user(PerfilEnum.ROLE_CLIENTE);
        var expiredSigner = new JwtService(secret, -10000);
        unauthorized(protectedGet(expiredSigner.generateToken(user.getEmail(), user.getId(), "ROLE_CLIENTE")));
    }

    @Test
    void jwtValidoPassaPorFiltrosEAplicacao() throws Exception {
        var user = user(PerfilEnum.ROLE_CLIENTE);
        protectedGet(token(user)).andExpect(status().isOk()).andExpect(jsonPath("$.content").isEmpty());
    }

    @Test
    void jwtComPapelLegadoNaoGanhaPermissao() throws Exception {
        var client = user(PerfilEnum.ROLE_CLIENTE);
        protectedGet(jwt.generateToken(client.getEmail(), client.getId(), "ROLE_ENGENHEIRO")).andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.type").value("urn:vistoria:problem:forbidden"))
                .andExpect(jsonPath("$.title").value("Acesso negado"))
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.detail").value("Seu perfil não possui permissão para acessar este recurso."))
                .andExpect(jsonPath("$.instance").value(PATH));
    }

    @Test
    void perfilDesconhecidoNaoGanhaPermissao() throws Exception {
        var user = user(PerfilEnum.ROLE_CLIENTE);
        protectedGet(jwt.generateToken(user.getEmail(), user.getId(), "ROLE_ADMIN"))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.status").value(403));
    }

    @Test
    void outroDonoNaoRecebeConteudoDaVistoria() throws Exception {
        var owner = user(PerfilEnum.ROLE_CLIENTE);
        var other = user(PerfilEnum.ROLE_CLIENTE);
        var created = mvc.perform(post("/api/vistorias").header(HttpHeaders.AUTHORIZATION, "Bearer " + token(owner))
                        .contentType(MediaType.APPLICATION_JSON).content("""
                                {"endereco":"Endereço privado da fixture", "tipoImovel":"APARTAMENTO",
                                 "ambientes":[{"tipo":"SALA","nome":"Sala privada"}]}
                                """))
                .andExpect(status().isCreated()).andReturn().getResponse();
        long id = mapper.readTree(created.getContentAsString()).get("id").asLong();
        String path = "/api/vistorias/" + id;
        var denied = mvc.perform(get(path).header(HttpHeaders.AUTHORIZATION, "Bearer " + token(other)))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.type").value("urn:vistoria:problem:forbidden"))
                .andExpect(jsonPath("$.title").value("Acesso negado"))
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.detail").value("Você não tem permissão para acessar esta vistoria."))
                .andExpect(jsonPath("$.instance").value(path)).andReturn().getResponse();
        assertThat(denied.getContentAsString()).doesNotContain("Endereço privado da fixture", "Sala privada", "token", "senha");
    }

    @ParameterizedTest
    @ValueSource(strings = {"POST", "PUT"})
    void preflightAceitaMetodoEHeadersSemJwt(String method) throws Exception {
        mvc.perform(options("/api/vistorias/1/roteiro").header(HttpHeaders.ORIGIN, ORIGIN)
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, method)
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "Authorization,Content-Type"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, ORIGIN))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_HEADERS, "Authorization, Content-Type"))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_METHODS, containsString(method)))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_CREDENTIALS, "true"));
    }

    @Test
    void origemExternaNaoRecebeAcessoCors() throws Exception {
        mvc.perform(options(PATH).header(HttpHeaders.ORIGIN, "https://externo.test")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET"))
                .andExpect(status().isForbidden())
                .andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN));
    }

    @Test
    void origemRealMantemRfc9457QuandoSemJwt() throws Exception {
        unauthorized(mvc.perform(get(PATH).header(HttpHeaders.ORIGIN, ORIGIN)))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, ORIGIN));
    }

    @Test
    void errosDeCredencialNaoExpoemSenhaJwtOuSegredoNoCorpoENoLog(CapturedOutput output) throws Exception {
        String sensitiveToken = "invalid-token-sensitive-fixture";
        String sensitivePassword = "senha-sensivel-nao-expor-no-log";
        unauthorized(protectedGet(sensitiveToken));
        var response = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(java.util.Map.of("email", "ausente-security@example.test", "senha", sensitivePassword))))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.token").doesNotExist())
                .andReturn().getResponse();
        assertThat(response.getContentAsString()).doesNotContain(sensitivePassword, sensitiveToken, secret);
        assertThat(output.getAll()).doesNotContain(sensitivePassword, sensitiveToken, secret);
    }
}
