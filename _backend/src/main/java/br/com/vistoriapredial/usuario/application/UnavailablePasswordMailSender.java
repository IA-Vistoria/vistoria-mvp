package br.com.vistoriapredial.usuario.application;

import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.stereotype.Component;
import br.com.vistoriapredial.usuario.application.exception.PasswordRecoveryUnavailableException;

@Component
@ConditionalOnMissingBean(PasswordMailSender.class)
public class UnavailablePasswordMailSender implements PasswordMailSender {
    @Override
    public void send(String email, String link) {
        throw new PasswordRecoveryUnavailableException();
    }

    @Override
    public boolean isAvailable() { return false; }
}
