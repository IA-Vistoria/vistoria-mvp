package br.com.vistoriapredial.usuario.web;

import br.com.vistoriapredial.usuario.application.PasswordMailSender;
import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.usuario.persistence.PasswordResetTokenRepository;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:password-recovery-contract;MODE=Oracle;DB_CLOSE_DELAY=-1",
        "app.password-recovery.public-url=https://vistoria-app.test"
})
@AutoConfigureMockMvc
class PasswordRecoveryAcceptanceTest {
    private static final Instant BASE_TIME = Instant.parse("2026-01-01T12:00:00Z");

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired UsuarioRepository users;
    @Autowired PasswordResetTokenRepository resetTokens;
    @Autowired PasswordEncoder passwords;
    @MockBean PasswordMailSender mail;
    @MockBean Clock clock;
    @Autowired @Qualifier("passwordRecoveryExecutor") ThreadPoolTaskExecutor deliveryExecutor;

    private final AtomicReference<String> deliveredLink = new AtomicReference<>();
    private Usuario local;
    private String testIp;

    @BeforeEach
    void setUp() {
        aguardarFilaDrenar();
        when(mail.isAvailable()).thenReturn(true);
        when(clock.instant()).thenReturn(BASE_TIME);
        when(clock.getZone()).thenReturn(ZoneOffset.UTC);
        deliveredLink.set(null);
        testIp = "test-ip-" + UUID.randomUUID();
        doAnswer(invocation -> { deliveredLink.set(invocation.getArgument(1)); return null; })
                .when(mail).send(anyString(), anyString());
        local = users.saveAndFlush(new Usuario("Recuperação", UUID.randomUUID() + "@example.test",
                passwords.encode("SenhaAntiga123!"), PerfilEnum.ROLE_CLIENTE));
    }

    @AfterEach
    void aguardarFilaDrenar() {
        await().atMost(java.time.Duration.ofSeconds(12)).until(() ->
                deliveryExecutor.getActiveCount() == 0
                        && deliveryExecutor.getThreadPoolExecutor().getQueue().isEmpty());
    }

    @Test
    void solicitaSemEnumerarEEntregaLinkAbsolutoNoFragmentoComHashApenas() throws Exception {
        var body = mapper.writeValueAsBytes(Map.of("email", local.getEmail()));
        mvc.perform(post("/api/auth/password-recovery-requests").with(request -> { request.setRemoteAddr(testIp); return request; })
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isAccepted());
        aguardarEntrega();
        assertThat(deliveredLink).hasValueSatisfying(link -> {
            assertThat(link).startsWith("https://vistoria-app.test/reset-password#token=");
            assertThat(link).doesNotContain("?");
        });
        String token = deliveredLink.get().substring(deliveredLink.get().indexOf("token=") + 6);
        var persisted = resetTokens.findAll().stream().filter(t -> t.getUsuario().getId().equals(local.getId())).findFirst().orElseThrow();
        assertThat(persisted.getTokenHash()).doesNotContain(token).hasSize(64);

        mvc.perform(post("/api/auth/password-recovery-requests").with(request -> { request.setRemoteAddr(testIp); return request; }).contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("email", "missing@example.test"))))
                .andExpect(status().isAccepted());
    }

    @Test
    void espacosNasPontasDoEmailNaoImpedemOLink() throws Exception {
        solicitarSemExporResultado("  " + local.getEmail() + "  ", testIp).andExpect(status().isAccepted());
        aguardarEntrega();
        aguardarFilaDrenar();
        verify(mail).send(eq(local.getEmail()), anyString());
    }

    @Test
    void contaAntigaComMaiusculasRecebeLinkPedidoEmMinusculas() throws Exception {
        String sufixo = UUID.randomUUID().toString();
        Usuario antiga = users.saveAndFlush(new Usuario("Conta antiga", "Fulano." + sufixo + "@Gmail.com",
                passwords.encode("SenhaAntiga123!"), PerfilEnum.ROLE_CLIENTE));
        solicitarSemExporResultado("fulano." + sufixo + "@gmail.com", testIp).andExpect(status().isAccepted());
        aguardarEntrega();
        aguardarFilaDrenar();
        verify(mail).send(eq(antiga.getEmail()), anyString());
        reset(deliveredLink.get().split("token=")[1], "SenhaNova123!").andExpect(status().isNoContent());
        assertThat(passwords.matches("SenhaNova123!", users.findById(antiga.getId()).orElseThrow().getSenha())).isTrue();
    }

    @Test
    void contasAntigasEquivalentesSoRecebemLinkPeloEmailExato() throws Exception {
        String sufixo = UUID.randomUUID().toString();
        Usuario maiuscula = users.saveAndFlush(new Usuario("Maiúscula", "A." + sufixo + "@x.com",
                passwords.encode("SenhaAntiga123!"), PerfilEnum.ROLE_CLIENTE));
        Usuario dominio = users.saveAndFlush(new Usuario("Domínio", "a." + sufixo + "@X.com",
                passwords.encode("SenhaAntiga123!"), PerfilEnum.ROLE_CLIENTE));
        solicitarSemExporResultado("a." + sufixo + "@x.com", testIp).andExpect(status().isAccepted())
                .andExpect(result -> assertThat(result.getResponse().getContentAsString()).isEmpty());
        aguardarFilaDrenar();
        verify(mail, never()).send(anyString(), anyString());
        assertThat(resetTokens.findAll().stream().map(t -> t.getUsuario().getId()))
                .doesNotContain(maiuscula.getId(), dominio.getId());

        solicitarSemExporResultado("A." + sufixo + "@x.com", testIp).andExpect(status().isAccepted());
        aguardarEntrega();
        aguardarFilaDrenar();
        verify(mail).send(eq(maiuscula.getEmail()), anyString());
        assertThat(resetTokens.findAll().stream().map(t -> t.getUsuario().getId()))
                .contains(maiuscula.getId()).doesNotContain(dominio.getId());
    }

    @Test
    void tokenExpiraEmTrintaMinutosEReusoFalha() throws Exception {
        solicitar();
        String token = deliveredLink.get().substring(deliveredLink.get().indexOf("token=") + 6);
        when(clock.instant()).thenReturn(BASE_TIME.plusSeconds(30 * 60L));
        mvc.perform(post("/api/auth/password-resets").contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("token", token, "senha", "SenhaNova123!"))))
                .andExpect(status().isBadRequest());
        when(clock.instant()).thenReturn(BASE_TIME.plusSeconds(60));
        mvc.perform(post("/api/auth/password-resets").contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("token", token, "senha", "SenhaNova123!"))))
                .andExpect(status().isNoContent());
        mvc.perform(post("/api/auth/password-resets").contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("token", token, "senha", "OutraSenha123!"))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void resetRevogaJwtAnteriorEPermiteSomenteSenhaNova() throws Exception {
        String oldToken = login("SenhaAntiga123!");
        solicitar();
        String token = deliveredLink.get().substring(deliveredLink.get().indexOf("token=") + 6);
        when(clock.instant()).thenReturn(BASE_TIME.plusSeconds(60));
        mvc.perform(post("/api/auth/password-resets").contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("token", token, "senha", "SenhaNova123!"))))
                .andExpect(status().isNoContent());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("email", local.getEmail(), "senha", "SenhaAntiga123!"))))
                .andExpect(status().isUnauthorized());
        var newLogin = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("email", local.getEmail(), "senha", "SenhaNova123!"))))
                .andExpect(status().isOk()).andReturn().getResponse();
        String newToken = mapper.readTree(newLogin.getContentAsString()).get("token").asText();
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get("/api/vistorias/minhas")
                        .header("Authorization", "Bearer " + oldToken)).andExpect(status().isUnauthorized());
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get("/api/vistorias/minhas")
                        .header("Authorization", "Bearer " + newToken)).andExpect(status().isOk());
    }

    @Test
    void smtpIndisponivelNaoConsultaContaNemEnumeraExistencia() throws Exception {
        when(mail.isAvailable()).thenReturn(false);
        var body = mapper.writeValueAsBytes(Map.of("email", local.getEmail()));
        var missing = mapper.writeValueAsBytes(Map.of("email", "missing@example.test"));
        mvc.perform(post("/api/auth/password-recovery-requests").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isServiceUnavailable());
        mvc.perform(post("/api/auth/password-recovery-requests").contentType(MediaType.APPLICATION_JSON).content(missing))
                .andExpect(status().isServiceUnavailable());
        verify(mail, never()).send(anyString(), anyString());
    }

    @Test
    void falhaDeEntregaMantemRespostaNeutraEInvalidaTokenMesmoParaContaElegivel() throws Exception {
        Usuario google = users.saveAndFlush(Usuario.criarViaGoogle(
                "Google", UUID.randomUUID() + "@example.test"));
        doAnswer(invocation -> {
            deliveredLink.set(invocation.getArgument(1));
            throw new IllegalStateException("SMTP recusou a entrega");
        }).when(mail).send(anyString(), anyString());

        var localResponse = solicitarSemExporResultado(local.getEmail(), "delivery-local").andReturn();
        var missingResponse = solicitarSemExporResultado("missing-delivery@example.test", "delivery-missing").andReturn();
        var googleResponse = solicitarSemExporResultado(google.getEmail(), "delivery-google").andReturn();

        assertThat(localResponse.getResponse().getStatus()).isEqualTo(202);
        assertThat(localResponse.getResponse().getContentAsString()).isEmpty();
        assertThat(missingResponse.getResponse().getStatus()).isEqualTo(202);
        assertThat(missingResponse.getResponse().getContentAsString()).isEmpty();
        assertThat(googleResponse.getResponse().getStatus()).isEqualTo(202);
        assertThat(googleResponse.getResponse().getContentAsString()).isEmpty();
        aguardarFilaDrenar();
        var token = resetTokens.findAll().stream()
                .filter(candidate -> candidate.getUsuario().getId().equals(local.getId()))
                .findFirst()
                .orElseThrow();
        assertThat(token.getUsedAt()).isNotNull();
        String rawToken = deliveredLink.get().split("token=")[1];
        mvc.perform(post("/api/auth/password-resets").contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("token", rawToken, "senha", "SenhaNova123!"))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void limiteCombinaEmailEIp() throws Exception {
        for (int i = 0; i < 5; i++) solicitar();
        mvc.perform(post("/api/auth/password-recovery-requests").contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("email", local.getEmail()))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void cotaReiniciaExatamenteDepoisDeUmaHoraEIpLimitaEmailsDiferentes() throws Exception {
        for (int i = 0; i < 5; i++) solicitar();
        when(clock.instant()).thenReturn(BASE_TIME.plusSeconds(3600));
        solicitar();

        when(clock.instant()).thenReturn(BASE_TIME);
        String sameIp = "192.0.2.10";
        for (int i = 0; i < 5; i++) {
            mvc.perform(post("/api/auth/password-recovery-requests")
                            .with(request -> { request.setRemoteAddr(sameIp); return request; })
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(mapper.writeValueAsBytes(Map.of("email", "other-" + i + "@example.test"))))
                    .andExpect(status().isAccepted());
        }
        mvc.perform(post("/api/auth/password-recovery-requests")
                        .with(request -> { request.setRemoteAddr(sameIp); return request; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("email", "other-six@example.test"))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void burstConcorrenteRespeitaCotaCombinadaDeEmailEIp() throws Exception {
        var ready = new CountDownLatch(8);
        var start = new CountDownLatch(1);
        var executor = Executors.newFixedThreadPool(8);
        var futures = new java.util.ArrayList<Future<Integer>>();
        for (int i = 0; i < 8; i++) {
            futures.add(executor.submit(() -> {
                ready.countDown();
                start.await();
                return solicitarSemExporResultado(local.getEmail(), "burst-ip").andReturn()
                        .getResponse().getStatus();
            }));
        }
        ready.await();
        start.countDown();
        var statuses = new java.util.ArrayList<Integer>();
        for (Future<Integer> future : futures) {
            statuses.add(future.get());
        }
        executor.shutdown();

        assertThat(statuses).containsExactlyInAnyOrder(202, 202, 202, 202, 202, 400, 400, 400);
    }

    @Test
    void doisResetsConcorrentesDoMesmoTokenPermitemSomenteUm() throws Exception {
        solicitar();
        String token = deliveredLink.get().substring(deliveredLink.get().indexOf("token=") + 6);
        when(clock.instant()).thenReturn(BASE_TIME.plusSeconds(60));
        var ready = new CountDownLatch(2);
        var start = new CountDownLatch(1);
        var executor = Executors.newFixedThreadPool(2);
        Future<Integer> first = executor.submit(() -> resetConcurrently(token, ready, start));
        Future<Integer> second = executor.submit(() -> resetConcurrently(token, ready, start));
        ready.await();
        start.countDown();
        int firstStatus = first.get();
        int secondStatus = second.get();
        executor.shutdown();
        assertThat(java.util.List.of(firstStatus, secondStatus)).containsExactlyInAnyOrder(204, 400);
    }

    @Test
    void respostaHttpNaoEsperaEntregaSmtpNemRevelaTipoDeConta() throws Exception {
        var entered = new CountDownLatch(1);
        var release = new CountDownLatch(1);
        doAnswer(invocation -> {
            entered.countDown();
            if (!release.await(10, TimeUnit.SECONDS)) throw new IllegalStateException("deadline teste");
            deliveredLink.set(invocation.getArgument(1));
            return null;
        }).when(mail).send(anyString(), anyString());
        try (var executor = Executors.newSingleThreadExecutor()) {
            var response = executor.submit(() -> solicitarSemExporResultado(local.getEmail(), testIp)
                    .andReturn().getResponse());
            try {
                assertThat(entered.await(5, TimeUnit.SECONDS)).isTrue();
                // SMTP segue bloqueado. O HTTP precisa terminar independentemente dele.
                assertThat(response.get(1, TimeUnit.SECONDS).getStatus()).isEqualTo(202);
                assertThat(response.get().getContentAsString()).isEmpty();
                var absent = solicitarSemExporResultado("absent-async@example.test", "async-absent")
                        .andReturn().getResponse();
                assertThat(absent.getStatus()).isEqualTo(202);
                assertThat(absent.getContentAsString()).isEmpty();
                Usuario google = users.saveAndFlush(Usuario.criarViaGoogle("Google", UUID.randomUUID() + "@example.test"));
                var googleResponse = solicitarSemExporResultado(google.getEmail(), "async-google")
                        .andReturn().getResponse();
                assertThat(googleResponse.getStatus()).isEqualTo(202);
                assertThat(googleResponse.getContentAsString()).isEmpty();
            } finally {
                release.countDown();
            }
        }
    }

    @Test
    void entregaSmtpOcorreForaDeTransacaoAposPersistirHash() throws Exception {
        var transactionActive = new AtomicReference<Boolean>();
        var tokenCommitted = new AtomicReference<Boolean>();
        doAnswer(invocation -> {
            transactionActive.set(TransactionSynchronizationManager.isActualTransactionActive());
            tokenCommitted.set(resetTokens.findAll().stream()
                    .anyMatch(token -> token.getUsuario().getId().equals(local.getId())));
            deliveredLink.set(invocation.getArgument(1));
            return null;
        }).when(mail).send(anyString(), anyString());
        solicitar();
        assertThat(transactionActive).hasValue(false);
        assertThat(tokenCommitted).hasValue(true);
    }

    @Test
    void primeiroResetRevogaLinksAnterioresDaMesmaContaMasNaoDeOutroCliente() throws Exception {
        String previousJwt = login("SenhaAntiga123!");
        solicitar();
        String linkA = deliveredLink.get().split("token=")[1];
        solicitar();
        String linkB = deliveredLink.get().split("token=")[1];
        assertThat(resetTokens.findAll().stream().filter(t -> t.getUsuario().getId().equals(local.getId()))
                .map(t -> t.getIssuedAuthVersion())).containsOnly(0L);
        Usuario other = users.saveAndFlush(new Usuario("Outro cliente", UUID.randomUUID() + "@example.test",
                passwords.encode("OutraSenha123!"), PerfilEnum.ROLE_CLIENTE));
        deliveredLink.set(null);
        solicitarSemExporResultado(other.getEmail(), "other-links-" + UUID.randomUUID())
                .andExpect(status().isAccepted());
        aguardarEntrega();
        aguardarFilaDrenar();
        String otherLink = deliveredLink.get().split("token=")[1];

        reset(linkB, "SenhaTitular123!").andExpect(status().isNoContent());
        reset(linkA, "SenhaAtacante123!").andExpect(status().isBadRequest());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("email", local.getEmail(), "senha", "SenhaAntiga123!"))))
                .andExpect(status().isUnauthorized());
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get("/api/vistorias/minhas")
                        .header("Authorization", "Bearer " + previousJwt)).andExpect(status().isUnauthorized());
        // Reset recusado deve reverter também o consumo do token, sem alterar a senha vigente.
        assertThat(resetTokens.findAll().stream().filter(t -> t.getUsuario().getId().equals(local.getId()))
                .filter(t -> t.getUsedAt() != null).count()).isEqualTo(1);
        String currentJwt = login("SenhaTitular123!");
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get("/api/vistorias/minhas")
                        .header("Authorization", "Bearer " + currentJwt)).andExpect(status().isOk());
        reset(otherLink, "SenhaOutroNova123!").andExpect(status().isNoContent());
        assertThat(passwords.matches("SenhaOutroNova123!", users.findById(other.getId()).orElseThrow().getSenha())).isTrue();

        solicitar();
        String newLink = deliveredLink.get().split("token=")[1];
        assertThat(resetTokens.findAll().stream().filter(t -> t.getUsuario().getId().equals(local.getId()))
                .map(t -> t.getIssuedAuthVersion())).containsExactlyInAnyOrder(0L, 0L, 1L);
        reset(newLink, "SenhaSeguinte123!").andExpect(status().isNoContent());
        assertThat(users.findById(local.getId()).orElseThrow().getAuthVersion()).isEqualTo(2L);
        login("SenhaSeguinte123!");
        reset(linkA, "SenhaAtacante123!").andExpect(status().isBadRequest());
    }

    @Test
    void doisLinksDistintosConcorrentesPermitemSomenteUmResetDaMesmaVersao() throws Exception {
        solicitar();
        String firstToken = deliveredLink.get().split("token=")[1];
        solicitar();
        String secondToken = deliveredLink.get().split("token=")[1];
        var ready = new CountDownLatch(2);
        var start = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(2)) {
            Future<Integer> first = executor.submit(() -> resetConcurrently(firstToken, ready, start));
            Future<Integer> second = executor.submit(() -> resetConcurrently(secondToken, ready, start));
            assertThat(ready.await(5, TimeUnit.SECONDS)).isTrue();
            start.countDown();
            assertThat(java.util.List.of(first.get(5, TimeUnit.SECONDS), second.get(5, TimeUnit.SECONDS)))
                    .containsExactlyInAnyOrder(204, 400);
        }
        assertThat(users.findById(local.getId()).orElseThrow().getAuthVersion()).isEqualTo(1L);
        assertThat(resetTokens.findAll().stream().filter(t -> t.getUsuario().getId().equals(local.getId()))
                .filter(t -> t.getUsedAt() != null).count()).isEqualTo(1);
        login("Concorrente123!");
        reset(firstToken, "NovaTentativa123!").andExpect(status().isBadRequest());
        reset(secondToken, "NovaTentativa123!").andExpect(status().isBadRequest());
    }

    private org.springframework.test.web.servlet.ResultActions reset(String token, String senha) throws Exception {
        return mvc.perform(post("/api/auth/password-resets").contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsBytes(Map.of("token", token, "senha", senha))));
    }

    private int resetConcurrently(String token, CountDownLatch ready, CountDownLatch start) throws Exception {
        ready.countDown();
        start.await();
        return mvc.perform(post("/api/auth/password-resets")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("token", token, "senha", "Concorrente123!"))))
                .andReturn().getResponse().getStatus();
    }

    private String login(String senha) throws Exception {
        var response = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("email", local.getEmail(), "senha", senha))))
                .andExpect(status().isOk()).andReturn().getResponse();
        return mapper.readTree(response.getContentAsString()).get("token").asText();
    }

    private void solicitar() throws Exception {
        deliveredLink.set(null);
        solicitarSemExporResultado(local.getEmail(), testIp).andExpect(status().isAccepted());
        aguardarEntrega();
        aguardarFilaDrenar();
    }

    private void aguardarEntrega() {
        await().atMost(java.time.Duration.ofSeconds(5)).until(() -> deliveredLink.get() != null);
    }

    private org.springframework.test.web.servlet.ResultActions solicitarSemExporResultado(
            String email, String ip) throws Exception {
        return mvc.perform(post("/api/auth/password-recovery-requests")
                .with(request -> { request.setRemoteAddr(ip); return request; })
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsBytes(Map.of("email", email))));
    }
}
