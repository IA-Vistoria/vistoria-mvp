package br.com.vistoriapredial.usuario.web;

import br.com.vistoriapredial.usuario.application.GoogleTokenVerifier;
import br.com.vistoriapredial.usuario.application.exception.InvalidGoogleTokenException;
import br.com.vistoriapredial.usuario.domain.AuthProviderEnum;
import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import br.com.vistoriapredial.vistoria.persistence.VistoriaRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:google-contract;MODE=Oracle;DB_CLOSE_DELAY=-1")
@AutoConfigureMockMvc
class GoogleLoginIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired UsuarioRepository users;
    @Autowired VistoriaRepository inspections;
    // Só a validação externa é substituída. Serviço, transação, banco e JWT continuam reais.
    @MockBean GoogleTokenVerifier google;

    String identity(boolean verified) {
        String email = UUID.randomUUID() + "@example.test";
        when(google.verificar("google-test-token")).thenReturn(new GoogleTokenVerifier.GoogleIdentity(email, "Conta Google", verified));
        return email;
    }

    ResultActions login(String token) throws Exception {
        return mvc.perform(post("/api/auth/google").contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsBytes(Map.of("idToken", token))));
    }

    @Test
    void primeiraContaPersisteIdentidadeEJwtAcessaVistoriaPropria() throws Exception {
        String email = identity(true);
        var response = login("google-test-token").andExpect(status().isOk())
                .andExpect(jsonPath("$.criadoAgora").value(true))
                .andExpect(jsonPath("$.nome").value("Conta Google"))
                .andExpect(jsonPath("$.perfil").value("ROLE_CLIENTE"))
                .andExpect(jsonPath("$.tipo").value("Bearer"))
                .andExpect(jsonPath("$.senha").doesNotExist()).andReturn().getResponse();
        var json = mapper.readTree(response.getContentAsString());
        var user = users.findByEmail(email).orElseThrow();
        assertThat(json.get("usuarioId").longValue()).isEqualTo(user.getId());
        assertThat(user.getNome()).isEqualTo("Conta Google");
        assertThat(user.getEmail()).isEqualTo(email);
        assertThat(user.getSenha()).isNull();
        assertThat(user.getAuthProvider()).isEqualTo(AuthProviderEnum.GOOGLE);
        assertThat(user.getPerfil()).isEqualTo(PerfilEnum.ROLE_CLIENTE);
        String bearer = "Bearer " + json.get("token").asText();
        var created = mvc.perform(post("/api/vistorias").header("Authorization", bearer)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"endereco":"Imóvel Google", "tipoImovel":"APARTAMENTO",
                                 "ambientes":[{"tipo":"SALA","nome":"Sala"}]}
                                """))
                .andExpect(status().isCreated()).andReturn().getResponse();
        long id = mapper.readTree(created.getContentAsString()).get("id").asLong();
        mvc.perform(get("/api/vistorias/" + id).header("Authorization", bearer))
                .andExpect(status().isOk()).andExpect(jsonPath("$.endereco").value("Imóvel Google"));
        assertThat(inspections.findById(id).orElseThrow().getCliente().getId()).isEqualTo(user.getId());
    }

    @Test
    void repeticaoMantemMesmoIdSemNovaConta() throws Exception {
        String email = identity(true);
        var first = mapper.readTree(login("google-test-token").andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        login("google-test-token").andExpect(status().isOk())
                .andExpect(jsonPath("$.criadoAgora").value(false))
                .andExpect(jsonPath("$.usuarioId").value(first.get("usuarioId").asLong()));
        assertThat(users.findAll().stream().filter(u -> u.getEmail().equals(email)).count()).isEqualTo(1);
    }

    @Test
    void emailLocalExistenteMantemSenhaEProvider() throws Exception {
        String email = identity(true);
        var local = users.saveAndFlush(new Usuario("Conta existente", email, "hash-local-preservado", PerfilEnum.ROLE_CLIENTE, null));
        login("google-test-token").andExpect(status().isOk())
                .andExpect(jsonPath("$.criadoAgora").value(false))
                .andExpect(jsonPath("$.usuarioId").value(local.getId()))
                .andExpect(jsonPath("$.nome").value("Conta existente"));
        var stored = users.findById(local.getId()).orElseThrow();
        assertThat(stored.getSenha()).isEqualTo("hash-local-preservado");
        assertThat(stored.getAuthProvider()).isEqualTo(AuthProviderEnum.LOCAL);
    }

    @Test
    void emailNaoVerificadoRetorna401SemCriarConta() throws Exception {
        String email = identity(false);
        login("google-test-token").andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("E-mail do Google não verificado"))
                .andExpect(jsonPath("$.token").doesNotExist());
        assertThat(users.findByEmail(email)).isEmpty();
    }

    @Test
    void tokenInvalidoRetorna401SemPersistir() throws Exception {
        long before = users.count();
        when(google.verificar("invalid-token")).thenThrow(new InvalidGoogleTokenException("Token do Google inválido ou expirado"));
        login("invalid-token").andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("Token do Google inválido ou expirado"))
                .andExpect(jsonPath("$.token").doesNotExist());
        assertThat(users.count()).isEqualTo(before);
    }

    @Test
    void dtoVazioRetorna422() throws Exception {
        login("").andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errors[0].pointer").value("#/idToken"));
    }

    @Test
    void jsonMalformadoRetorna400() throws Exception {
        mvc.perform(post("/api/auth/google").contentType(MediaType.APPLICATION_JSON).content("{"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.status").value(400));
    }
}
