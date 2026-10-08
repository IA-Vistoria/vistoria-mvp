package br.com.vistoriapredial.integration.google;

import br.com.vistoriapredial.usuario.application.GoogleTokenVerifier;
import br.com.vistoriapredial.usuario.application.exception.InvalidGoogleTokenException;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier;
import com.google.api.client.http.HttpTransport;
import com.google.api.client.http.javanet.NetHttpTransport;
import com.google.api.client.json.gson.GsonFactory;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.security.GeneralSecurityException;
import java.time.Instant;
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

    private static final Logger LOGGER = LoggerFactory.getLogger(GoogleIdTokenVerifierAdapter.class);
    private static final String GOOGLE_PUBLIC_CERTS_URL = "https://www.googleapis.com/oauth2/v3/certs";
    private final GoogleIdTokenVerifier verifier;
    private final String clientIdConfigurado;

    @Autowired
    public GoogleIdTokenVerifierAdapter(@Value("${google.oauth.client-id:}") String clientId) {
        this(clientId, new NetHttpTransport(), GOOGLE_PUBLIC_CERTS_URL);
    }

    GoogleIdTokenVerifierAdapter(String clientId, HttpTransport transport) {
        this(clientId, transport, GOOGLE_PUBLIC_CERTS_URL);
    }

    GoogleIdTokenVerifierAdapter(String clientId, HttpTransport transport, String certificatesUrl) {
        this.clientIdConfigurado = clientId;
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
            logarMotivoProvavelDaRejeicao(idToken);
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

    /**
     * {@code verifier.verify()} só devolve null ou lança exceção — nunca diz
     * qual verificação falhou (audiência, issuer, expiração, assinatura).
     * Pra diagnosticar sem acesso ao Google Cloud Console nem à VM, decodifica
     * o token de novo (sem validar assinatura — só leitura, nenhuma decisão de
     * segurança depende disso) e registra os claims relevantes comparados ao
     * que o servidor espera. Nunca loga o token inteiro nem o e-mail.
     */
    private void logarMotivoProvavelDaRejeicao(String idToken) {
        if (!LOGGER.isWarnEnabled()) {
            return;
        }
        try {
            GoogleIdToken semAssinaturaValidada =
                    GoogleIdToken.parse(GsonFactory.getDefaultInstance(), idToken);
            GoogleIdToken.Payload payload = semAssinaturaValidada.getPayload();
            long agoraEpochSegundos = Instant.now().getEpochSecond();
            LOGGER.warn(
                    "Login Google rejeitado (claims não verificadas, só diagnóstico): "
                            + "audienceDoToken={} audienceEsperada={} issuer={} "
                            + "expiraEm={} emitidoEm={} agoraNoServidor={}",
                    payload.getAudienceAsList(), clientIdConfigurado, payload.getIssuer(),
                    payload.getExpirationTimeSeconds(), payload.getIssuedAtTimeSeconds(),
                    agoraEpochSegundos);
        } catch (IOException | IllegalArgumentException e) {
            LOGGER.warn("Login Google rejeitado: token nem pôde ser decodificado pra diagnóstico ({})",
                    e.toString());
        }
    }
}
