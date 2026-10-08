package br.com.vistoriapredial.usuario.application;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;
import org.springframework.context.annotation.Profile;

@Component
@Profile("!test")
@ConditionalOnProperty(name = "app.password-recovery.smtp.enabled", havingValue = "true")
public class SmtpPasswordMailSender implements PasswordMailSender {
    private final JavaMailSender sender;
    private final String from;

    public SmtpPasswordMailSender(JavaMailSender sender,
                                   @Value("${app.password-recovery.smtp.from}") String from) {
        this.sender = sender;
        this.from = from;
    }

    @Override
    public void send(String email, String link) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(email);
        message.setSubject("Recuperação de acesso");
        message.setText("Abra este link para definir sua nova senha: " + link);
        sender.send(message);
    }
}
