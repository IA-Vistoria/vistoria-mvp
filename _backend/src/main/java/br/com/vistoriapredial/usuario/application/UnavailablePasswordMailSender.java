package br.com.vistoriapredial.usuario.application;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import br.com.vistoriapredial.usuario.application.exception.PasswordRecoveryUnavailableException;

@Component
@Profile("!test")
@ConditionalOnProperty(name = "app.password-recovery.smtp.enabled", havingValue = "false", matchIfMissing = true)
public class UnavailablePasswordMailSender implements PasswordMailSender {
    @Override
    public void send(String email, String link) {
        throw new PasswordRecoveryUnavailableException();
    }

    @Override
    public boolean isAvailable() { return false; }
}
