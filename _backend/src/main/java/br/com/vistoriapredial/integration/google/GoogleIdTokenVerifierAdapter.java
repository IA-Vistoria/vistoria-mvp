package br.com.vistoriapredial.integration.google;

import br.com.vistoriapredial.usuario.application.GoogleTokenVerifier;
import br.com.vistoriapredial.usuario.application.exception.InvalidGoogleTokenException;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier;
import com.google.api.client.googleapis.auth.oauth2.GoogleOAuthConstants;
import com.google.api.client.http.HttpTransport;
import com.google.api.client.http.javanet.NetHttpTransport;
import com.google.api.client.json.gson.GsonFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.security.GeneralSecurityException;
import java.util.Collections;

/**
 * Valida id_token do Google (Sign in with Google) contra os certificados
 * públicos do Google e a audiência (client-id) desta aplicação.
 *
 * <p>Sem GOOGLE_CLIENT_ID configurado, a aplicação continua subindo
 * normalmente (as demais rotas não dependem disso); só uma tentativa real
 * de login com Google falha, de forma explícita.
 */
@Component
public class GoogleIdTokenVerifierAdapter implements GoogleTokenVerifier {

    private static final String GOOGLE_PUBLIC_CERTS_URL = GoogleOAuthConstants.DEFAULT_PUBLIC_CERTS_ENCODED_URL;
    private final GoogleIdTokenVerifier verifier;

    @Autowired
    public GoogleIdTokenVerifierAdapter(@Value("${google.oauth.client-id:}") String clientId) {
        this(clientId, new NetHttpTransport(), GOOGLE_PUBLIC_CERTS_URL);
    }

    GoogleIdTokenVerifierAdapter(String clientId, HttpTransport transport) {
        this(clientId, transport, GOOGLE_PUBLIC_CERTS_URL);
    }

    GoogleIdTokenVerifierAdapter(String clientId, HttpTransport transport, String certificatesUrl) {
        this.verifier = (clientId == null || clientId.isBlank())
                ? null
                : new GoogleIdTokenVerifier.Builder(transport, GsonFactory.getDefaultInstance())
                        .setAudience(Collections.singletonList(clientId))
                        .setPublicCertsEncodedUrl(certificatesUrl)
                        .build();
    }

    @Override
    public GoogleIdentity verificar(String idToken) {
        if (verifier == null) {
            throw new InvalidGoogleTokenException("Login com Google não está configurado neste ambiente");
        }

        GoogleIdToken token;
        try {
            token = verifier.verify(idToken);
        } catch (GeneralSecurityException | IOException | IllegalArgumentException e) {
            throw new InvalidGoogleTokenException("Falha ao validar token do Google", e);
        }

        if (token == null) {
            throw new InvalidGoogleTokenException("Token do Google inválido ou expirado");
        }

        GoogleIdToken.Payload payload = token.getPayload();
        Boolean emailVerificado = payload.getEmailVerified();
        String nome = (String) payload.get("name");

        return new GoogleIdentity(
                payload.getEmail(),
                (nome == null || nome.isBlank()) ? payload.getEmail() : nome,
                Boolean.TRUE.equals(emailVerificado)
        );
    }
}
