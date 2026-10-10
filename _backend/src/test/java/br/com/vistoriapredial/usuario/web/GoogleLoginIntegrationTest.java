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
import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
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
    void emailLocalExistenteEntraNaMesmaContaEPassaParaGoogle() throws Exception {
        String email = identity(true);
        var local = users.saveAndFlush(new Usuario("Conta existente", email, "hash-local-preservado", PerfilEnum.ROLE_CLIENTE));
        long contasAntes = users.count();
        login("google-test-token").andExpect(status().isOk())
                .andExpect(jsonPath("$.usuarioId").value(local.getId()))
                .andExpect(jsonPath("$.criadoAgora").value(false))
                .andExpect(jsonPath("$.nome").value("Conta existente"))
                .andExpect(jsonPath("$.token").isNotEmpty());
        var stored = users.findById(local.getId()).orElseThrow();
        assertThat(stored.getSenha()).isNull();
        assertThat(stored.getAuthProvider()).isEqualTo(AuthProviderEnum.GOOGLE);
        assertThat(stored.getAuthVersion()).isEqualTo(1L);
        assertThat(stored.getNome()).isEqualTo("Conta existente");
        assertThat(stored.getPerfil()).isEqualTo(PerfilEnum.ROLE_CLIENTE);
        assertThat(users.count()).isEqualTo(contasAntes);
    }

    @Test
    void contaLocalQueDifereSoNaCaixaRetornaConflitoSemCriarConta() throws Exception {
        String sufixo = UUID.randomUUID().toString();
        users.saveAndFlush(new Usuario("Conta antiga", "Fulano." + sufixo + "@Gmail.com",
                "hash-local-preservado", PerfilEnum.ROLE_CLIENTE));
        identity("fulano." + sufixo + "@gmail.com");
        long before = users.count();
        login("google-test-token").andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.detail").value("E-mail já cadastrado com senha. Entre com sua senha ou recupere o acesso."))
                .andExpect(jsonPath("$.token").doesNotExist());
        assertThat(users.count()).isEqualTo(before);
        assertThat(users.findByEmailIgnoreCase("fulano." + sufixo + "@gmail.com"))
                .extracting(Usuario::getAuthProvider, Usuario::getSenha, Usuario::getAuthVersion)
                .containsExactly(org.assertj.core.groups.Tuple.tuple(AuthProviderEnum.LOCAL, "hash-local-preservado", 0L));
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
    void cadastroAntecipadoPerdeAcessoQuandoDonoDoEmailEntraComGoogle() throws Exception {
        String email = identity(true);
        var registered = mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("nome", "Nome cadastrado",
                                "email", email, "senha", "SenhaAtacante123!"))))
                .andExpect(status().isCreated()).andReturn().getResponse();
        var registeredJson = mapper.readTree(registered.getContentAsString());
        long userId = registeredJson.get("usuarioId").asLong();
        String oldBearer = "Bearer " + registeredJson.get("token").asText();
        var created = mvc.perform(post("/api/vistorias").header("Authorization", oldBearer)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"endereco":"Dados da conta local", "tipoImovel":"APARTAMENTO",
                                 "ambientes":[{"tipo":"SALA","nome":"Sala"}]}
                                """))
                .andExpect(status().isCreated()).andReturn().getResponse();
        long inspectionId = mapper.readTree(created.getContentAsString()).get("id").asLong();
        long accountsBeforeGoogle = users.count();

        var google = mapper.readTree(login("google-test-token").andExpect(status().isOk())
                .andExpect(jsonPath("$.usuarioId").value(userId))
                .andExpect(jsonPath("$.criadoAgora").value(false))
                .andReturn().getResponse().getContentAsString());
        String googleBearer = "Bearer " + google.get("token").asText();

        // Quem cadastrou o e-mail antes perde a senha e a sessão; o dono do Gmail fica com os dados.
        mvc.perform(get("/api/vistorias/" + inspectionId).header("Authorization", oldBearer))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("email", email, "senha", "SenhaAtacante123!"))))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.token").doesNotExist());
        mvc.perform(get("/api/vistorias/" + inspectionId).header("Authorization", googleBearer))
                .andExpect(status().isOk()).andExpect(jsonPath("$.endereco").value("Dados da conta local"));
        assertThat(users.count()).isEqualTo(accountsBeforeGoogle);
        assertThat(inspections.findById(inspectionId).orElseThrow().getCliente().getId()).isEqualTo(userId);

        // Logins Google seguintes não revogam de novo a sessão do dono.
        login("google-test-token").andExpect(status().isOk()).andExpect(jsonPath("$.usuarioId").value(userId));
        mvc.perform(get("/api/vistorias/" + inspectionId).header("Authorization", googleBearer))
                .andExpect(status().isOk());
        assertThat(users.findById(userId).orElseThrow().getAuthVersion()).isEqualTo(1L);

        // Conta assumida pelo Google não recebe link de senha, como qualquer conta Google.
        when(mail.isAvailable()).thenReturn(true);
        mvc.perform(post("/api/auth/password-recovery-requests").contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("email", email))))
                .andExpect(status().isAccepted());
        aguardarEntregaAntesDeResetarMocks();
        verify(mail, never()).send(anyString(), anyString());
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
    void emailNaoVerificadoNaoAssumeContaLocalExistente() throws Exception {
        String email = identity(false);
        var local = users.saveAndFlush(new Usuario("Conta existente", email, "hash-local-preservado", PerfilEnum.ROLE_CLIENTE));
        login("google-test-token").andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("E-mail do Google não verificado"))
                .andExpect(jsonPath("$.token").doesNotExist());
        var stored = users.findById(local.getId()).orElseThrow();
        assertThat(stored.getAuthProvider()).isEqualTo(AuthProviderEnum.LOCAL);
        assertThat(stored.getSenha()).isEqualTo("hash-local-preservado");
        assertThat(stored.getAuthVersion()).isZero();
    }

    @Test
    void emailReservadoDaContaDemoNaoEntraPeloGoogle() throws Exception {
        identity("demo@vistoria.app");
        long before = users.count();
        login("google-test-token").andExpect(status().isConflict())
                .andExpect(jsonPath("$.token").doesNotExist());
        assertThat(users.count()).isEqualTo(before);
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
