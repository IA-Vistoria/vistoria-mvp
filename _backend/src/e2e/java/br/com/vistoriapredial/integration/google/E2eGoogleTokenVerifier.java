package br.com.vistoriapredial.integration.google;

import br.com.vistoriapredial.usuario.application.GoogleTokenVerifier;
import br.com.vistoriapredial.usuario.application.exception.InvalidGoogleTokenException;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Primary;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component
@Primary
@Profile("e2e")
@ConditionalOnProperty(name = "app.e2e.google-stub", havingValue = "true")
public class E2eGoogleTokenVerifier implements GoogleTokenVerifier {

    @Override
    public GoogleIdentity verificar(String idToken) {
        if (idToken == null || !idToken.startsWith("e2e-google:")) {
            throw new InvalidGoogleTokenException("Token do Google inválido ou expirado");
        }
        String email = idToken.substring("e2e-google:".length());
        if (!email.matches("[a-z0-9-]+@vistoria\\.test")) {
            throw new InvalidGoogleTokenException("Token do Google inválido ou expirado");
        }
        return new GoogleIdentity(email, "Cliente Google E2E", true);
    }
}
