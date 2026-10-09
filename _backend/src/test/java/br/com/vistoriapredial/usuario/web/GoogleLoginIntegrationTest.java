package br.com.vistoriapredial.usuario.web;

import br.com.vistoriapredial.usuario.application.GoogleTokenVerifier;
import br.com.vistoriapredial.usuario.application.PasswordMailSender;
import br.com.vistoriapredial.usuario.application.exception.InvalidGoogleTokenException;
import br.com.vistoriapredial.usuario.domain.AuthProviderEnum;
import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import br.com.vistoriapredial.vistoria.persistence.VistoriaRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.AfterEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;
import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.ArgumentMatchers.anyString;
import static org.awaitility.Awaitility.await;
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
    @MockBean PasswordMailSender mail;
    @Autowired @Qualifier("passwordRecoveryExecutor") ThreadPoolTaskExecutor recoveryExecutor;

    @AfterEach
    void aguardarEntregaAntesDeResetarMocks() {
        await().atMost(Duration.ofSeconds(10)).until(() -> recoveryExecutor.getActiveCount() == 0
                && recoveryExecutor.getThreadPoolExecutor().getQueue().isEmpty());
    }

    String identity(boolean verified) {
        String email = UUID.randomUUID() + "@example.test";
        when(google.verificar("google-test-token")).thenReturn(new GoogleTokenVerifier.GoogleIdentity(email, "Conta Google", verified));
        return email;
    }

    void identity(String email) {
        when(google.verificar("google-test-token")).thenReturn(new GoogleTokenVerifier.GoogleIdentity(email, "Conta Google", true));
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
    void emailLocalExistenteRetornaConflitoSemJwtNemAlterarConta() throws Exception {
        String email = identity(true);
        var local = users.saveAndFlush(new Usuario("Conta existente", email, "hash-local-preservado", PerfilEnum.ROLE_CLIENTE));
        login("google-test-token").andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.token").doesNotExist())
                .andExpect(jsonPath("$.detail").value("E-mail já cadastrado com senha. Entre com sua senha ou recupere o acesso."));
        var stored = users.findById(local.getId()).orElseThrow();
        assertThat(stored.getSenha()).isEqualTo("hash-local-preservado");
        assertThat(stored.getNome()).isEqualTo("Conta existente");
        assertThat(stored.getAuthVersion()).isZero();
        assertThat(stored.getAuthProvider()).isEqualTo(AuthProviderEnum.LOCAL);
    }

    @Test
    void contaLocalQueDifereSoNaCaixaRetornaConflitoSemCriarConta() throws Exception {
        String sufixo = UUID.randomUUID().toString();
        users.saveAndFlush(new Usuario("Conta antiga", "Fulano." + sufixo + "@Gmail.com",
                "hash-local-preservado", PerfilEnum.ROLE_CLIENTE));
        identity("fulano." + sufixo + "@gmail.com");
        long before = users.count();
        login("google-test-token").andExpect(status().isConflict())
                .andExpect(jsonPath("$.token").doesNotExist());
        assertThat(users.count()).isEqualTo(before);
        assertThat(users.findByEmailIgnoreCase("fulano." + sufixo + "@gmail.com"))
                .extracting(Usuario::getAuthProvider).containsExactly(AuthProviderEnum.LOCAL);
    }

    @Test
    void contaGoogleEReaproveitadaComEmailEmOutraCaixa() throws Exception {
        String sufixo = UUID.randomUUID().toString();
        identity("Fulano." + sufixo + "@Gmail.com");
        var first = mapper.readTree(login("google-test-token").andExpect(status().isOk())
                .andExpect(jsonPath("$.criadoAgora").value(true)).andReturn().getResponse().getContentAsString());
        identity("FULANO." + sufixo + "@GMAIL.COM");
        login("google-test-token").andExpect(status().isOk())
                .andExpect(jsonPath("$.criadoAgora").value(false))
                .andExpect(jsonPath("$.usuarioId").value(first.get("usuarioId").asLong()));
        assertThat(users.findByEmailIgnoreCase("fulano." + sufixo + "@gmail.com"))
                .extracting(Usuario::getEmail).containsExactly("fulano." + sufixo + "@gmail.com");
    }

    @Test
    void cadastroAntecipadoNaoAssociaGoogleERecuperacaoRevogaAcessoAnterior() throws Exception {
        String email = identity(true);
        var registered = mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("nome", "Nome cadastrado",
                                "email", email, "senha", "SenhaAtacante123!"))))
                .andExpect(status().isCreated()).andReturn().getResponse();
        var registeredJson = mapper.readTree(registered.getContentAsString());
        long userId = registeredJson.get("usuarioId").asLong();
        String oldBearer = "Bearer " + registeredJson.get("token").asText();
        var before = users.findById(userId).orElseThrow();
        String oldHash = before.getSenha();
        long accountsBeforeGoogle = users.count();
        var created = mvc.perform(post("/api/vistorias").header("Authorization", oldBearer)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"endereco":"Dados da conta local", "tipoImovel":"APARTAMENTO",
                                 "ambientes":[{"tipo":"SALA","nome":"Sala"}]}
                                """))
                .andExpect(status().isCreated()).andReturn().getResponse();
        long inspectionId = mapper.readTree(created.getContentAsString()).get("id").asLong();

        login("google-test-token").andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.token").doesNotExist())
                .andExpect(jsonPath("$.usuarioId").doesNotExist());
        var unchanged = users.findById(userId).orElseThrow();
        assertThat(unchanged.getSenha()).isEqualTo(oldHash);
        assertThat(unchanged.getNome()).isEqualTo("Nome cadastrado");
        assertThat(unchanged.getAuthProvider()).isEqualTo(AuthProviderEnum.LOCAL);
        assertThat(unchanged.getAuthVersion()).isZero();
        assertThat(users.count()).isEqualTo(accountsBeforeGoogle);
        assertThat(inspections.findById(inspectionId).orElseThrow().getCliente().getId()).isEqualTo(userId);
        // Um id_token externo não é uma sessão da aplicação; o caller rejeitado não ganha owner.
        mvc.perform(get("/api/vistorias/" + inspectionId)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/vistorias/" + inspectionId)
                        .header("Authorization", "Bearer google-test-token"))
                .andExpect(status().isUnauthorized());

        var resetLink = new AtomicReference<String>();
        when(mail.isAvailable()).thenReturn(true);
        doAnswer(invocation -> { resetLink.set(invocation.getArgument(1)); return null; })
                .when(mail).send(anyString(), anyString());
        mvc.perform(post("/api/auth/password-recovery-requests").contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("email", email))))
                .andExpect(status().isAccepted());
        await().atMost(Duration.ofSeconds(5)).until(() -> resetLink.get() != null);
        aguardarEntregaAntesDeResetarMocks();
        String resetToken = resetLink.get().split("token=")[1];
        mvc.perform(post("/api/auth/password-resets").contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("token", resetToken, "senha", "SenhaTitular123!"))))
                .andExpect(status().isNoContent());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("email", email, "senha", "SenhaAtacante123!"))))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/vistorias/" + inspectionId).header("Authorization", oldBearer))
                .andExpect(status().isUnauthorized());
        var legitimate = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("email", email, "senha", "SenhaTitular123!"))))
                .andExpect(status().isOk()).andReturn().getResponse();
        var legitimateJson = mapper.readTree(legitimate.getContentAsString());
        assertThat(legitimateJson.get("usuarioId").asLong()).isEqualTo(userId);
        mvc.perform(get("/api/vistorias/" + inspectionId)
                        .header("Authorization", "Bearer " + legitimateJson.get("token").asText()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.endereco").value("Dados da conta local"));
        assertThat(users.findById(userId).orElseThrow().getAuthProvider()).isEqualTo(AuthProviderEnum.LOCAL);
        login("google-test-token").andExpect(status().isConflict()).andExpect(jsonPath("$.token").doesNotExist());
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
