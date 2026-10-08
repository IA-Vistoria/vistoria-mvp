package br.com.vistoriapredial.usuario.application;

import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnMissingBean(PasswordMailSender.class)
public class UnavailablePasswordMailSender implements PasswordMailSender {
    @Override
    public void send(String email, String link) {
        throw new IllegalStateException("Recuperação de senha indisponível: SMTP não configurado");
    }
}
