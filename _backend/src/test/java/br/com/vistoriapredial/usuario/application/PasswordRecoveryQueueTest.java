package br.com.vistoriapredial.usuario.application;

import br.com.vistoriapredial.config.AsyncConfig;
import br.com.vistoriapredial.usuario.persistence.PasswordResetTokenRepository;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import org.junit.jupiter.api.Test;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Clock;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

class PasswordRecoveryQueueTest {
    private final UsuarioRepository users = mock(UsuarioRepository.class);
    private final PasswordResetTokenRepository tokens = mock(PasswordResetTokenRepository.class);
    private final PasswordRecoveryDelivery delivery = mock(PasswordRecoveryDelivery.class);
    private final PasswordMailSender availableMail = new PasswordMailSender() {
        @Override public boolean isAvailable() { return true; }
        @Override public void send(String email, String link) { throw new AssertionError("SMTP no HTTP"); }
    };

    @Test
    void solicitacaoEnfileiraTodosEmailsSemConsultarContaNoHttp() {
        List<Runnable> queue = new ArrayList<>();
        var service = service(queue::add);
        service.request(" Local@Example.Test ", "192.0.2.1");
        service.request("google@example.test", "192.0.2.2");
        service.request("missing@example.test", "192.0.2.3");
        assertThat(queue).hasSize(3);
        verifyNoInteractions(users, tokens, delivery);
    }

    @Test
    void filaLimitadaRejeitaSemExecutarNoHttpOuConsultarConta() throws Exception {
        ThreadPoolTaskExecutor executor = (ThreadPoolTaskExecutor) new AsyncConfig().passwordRecoveryExecutor();
        var workersStarted = new CountDownLatch(2);
        var release = new CountDownLatch(1);
        try {
            // Dois workers e cem pendências saturam o executor real de produção.
            for (int i = 0; i < 102; i++) {
                executor.execute(() -> {
                    workersStarted.countDown();
                    try {
                        if (!release.await(10, TimeUnit.SECONDS)) throw new AssertionError("deadline teste");
                    } catch (InterruptedException interrupted) {
                        Thread.currentThread().interrupt();
                    }
                });
            }
            assertThat(workersStarted.await(5, TimeUnit.SECONDS)).isTrue();
            assertThat(executor.getThreadPoolExecutor().getQueue()).hasSize(100);
            var service = service(executor);
            assertThatCode(() -> service.request("local@example.test", "192.0.2.1")).doesNotThrowAnyException();
            assertThatCode(() -> service.request("missing@example.test", "192.0.2.2")).doesNotThrowAnyException();
            assertThatCode(() -> service.request("google@example.test", "192.0.2.3")).doesNotThrowAnyException();
            verifyNoInteractions(users, tokens, delivery);
            assertThat(executor.getThreadPoolExecutor().getQueue()).hasSize(100);
        } finally {
            release.countDown();
            executor.shutdown();
        }
    }

    private PasswordRecoveryService service(org.springframework.core.task.TaskExecutor executor) {
        return new PasswordRecoveryService(users, tokens, mock(PasswordEncoder.class), availableMail,
                Clock.systemUTC(), delivery, executor, 5, Duration.ofHours(1));
    }
}
