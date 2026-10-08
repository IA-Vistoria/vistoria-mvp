package br.com.vistoriapredial.usuario.application;

import com.icegreen.greenmail.util.GreenMail;
import com.icegreen.greenmail.util.ServerSetup;
import jakarta.mail.Message;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mail.javamail.JavaMailSenderImpl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class SmtpPasswordMailSenderIntegrationTest {
    private GreenMail greenMail;

    @BeforeEach
    void setUp() {
        greenMail = new GreenMail(new ServerSetup(0, "127.0.0.1", ServerSetup.PROTOCOL_SMTP));
        greenMail.start();
    }

    @AfterEach
    void tearDown() {
        greenMail.stop();
    }

    @Test
    void entregaEnderecoELinkNoServidorSmtpDescartavel() throws Exception {
        var sender = new SmtpPasswordMailSender(javaMailSender(), "no-reply@vistoria.test");
        String link = "https://vistoria.test/reset-password#token=token-test";

        sender.send("cliente@vistoria.test", link);

        assertThat(greenMail.waitForIncomingEmail(5_000, 1)).isTrue();
        var message = greenMail.getReceivedMessages()[0];
        assertThat(message.getRecipients(Message.RecipientType.TO)[0].toString())
                .isEqualTo("cliente@vistoria.test");
        assertThat(message.getFrom()[0].toString()).isEqualTo("no-reply@vistoria.test");
        assertThat(message.getContent().toString()).contains(link);
    }

    @Test
    void propagaFalhaDeConexaoSemEnviarParaServidorReal() {
        var sender = new SmtpPasswordMailSender(javaMailSender(), "no-reply@vistoria.test");
        greenMail.stop();

        assertThatThrownBy(() -> sender.send("cliente@vistoria.test", "http://link.test"))
                .isInstanceOf(RuntimeException.class);
    }

    private JavaMailSenderImpl javaMailSender() {
        var sender = new JavaMailSenderImpl();
        sender.setHost("127.0.0.1");
        sender.setPort(greenMail.getSmtp().getPort());
        sender.setProtocol("smtp");
        sender.setDefaultEncoding("UTF-8");
        return sender;
    }
}
