package br.com.vistoriapredial.config;

import br.com.vistoriapredial.usuario.application.*;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.mail.javamail.JavaMailSender;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

class PasswordMailProfilesTest {
    @ParameterizedTest
    @CsvSource({"prod,false,UnavailablePasswordMailSender", "prod,true,SmtpPasswordMailSender",
            "test,false,LocalPasswordMailSender", "test,true,LocalPasswordMailSender"})
    void selecionaUmAdapterComCondiçõesExclusivas(String profile, boolean enabled, String expected) {
        new ApplicationContextRunner()
                .withUserConfiguration(LocalPasswordMailSender.class, SmtpPasswordMailSender.class,
                        UnavailablePasswordMailSender.class)
                .withBean(JavaMailSender.class, () -> mock(JavaMailSender.class))
                .withPropertyValues("spring.profiles.active=" + profile,
                        "app.password-recovery.smtp.enabled=" + enabled,
                        "app.password-recovery.smtp.from=fixture@example.test")
                .run(context -> {
                    assertThat(context).hasSingleBean(PasswordMailSender.class);
                    assertThat(context.getBean(PasswordMailSender.class).getClass().getSimpleName())
                            .isEqualTo(expected);
                });
    }
}
