package br.com.vistoriapredial.config;

import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.autoconfigure.mail.MailSenderAutoConfiguration;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.support.ResourcePropertySource;
import org.springframework.mail.javamail.JavaMailSenderImpl;

import static org.assertj.core.api.Assertions.assertThat;

class PasswordRecoveryMailConfigurationTest {
    @Test
    void propriedadesPrincipaisConfiguramSenderComAuthTlsObrigatorioETimeouts() {
        new ApplicationContextRunner()
                .withConfiguration(AutoConfigurations.of(MailSenderAutoConfiguration.class))
                .withInitializer(context -> {
                    try {
                        // Lê main explicitamente: o application.properties de test não o substitui.
                        context.getEnvironment().getPropertySources().addLast(new ResourcePropertySource(
                                "main-mail-properties", new FileSystemResource("src/main/resources/application.properties")));
                    } catch (java.io.IOException failure) {
                        throw new IllegalStateException(failure);
                    }
                })
                .withPropertyValues("app.password-recovery.smtp.host=smtp.example.test",
                        "app.password-recovery.smtp.username=test-user",
                        "app.password-recovery.smtp.password=test-only-password")
                .run(context -> {
                    assertThat(context).hasNotFailed().hasSingleBean(JavaMailSenderImpl.class);
                    var sender = context.getBean(JavaMailSenderImpl.class);
                    assertThat(sender.getHost()).isEqualTo("smtp.example.test");
                    assertThat(sender.getPort()).isEqualTo(587);
                    assertThat(sender.getUsername()).isEqualTo("test-user");
                    assertThat(sender.getPassword()).isEqualTo("test-only-password");
                    assertThat(sender.getJavaMailProperties())
                            .containsEntry("mail.smtp.auth", "true")
                            .containsEntry("mail.smtp.starttls.enable", "true")
                            .containsEntry("mail.smtp.starttls.required", "true")
                            .containsEntry("mail.smtp.ssl.checkserveridentity", "true")
                            .containsEntry("mail.smtp.connectiontimeout", "5000")
                            .containsEntry("mail.smtp.timeout", "5000")
                            .containsEntry("mail.smtp.writetimeout", "5000");
                });
    }
}
