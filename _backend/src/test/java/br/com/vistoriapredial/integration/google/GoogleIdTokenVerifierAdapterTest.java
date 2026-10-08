package br.com.vistoriapredial.integration.google;

import br.com.vistoriapredial.usuario.application.exception.InvalidGoogleTokenException;
import com.google.api.client.testing.http.MockHttpTransport;
import com.google.api.client.testing.http.MockLowLevelHttpRequest;
import com.google.api.client.testing.http.MockLowLevelHttpResponse;
import io.jsonwebtoken.Jwts;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.PrivateKey;
import java.security.spec.PKCS8EncodedKeySpec;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class GoogleIdTokenVerifierAdapterTest {

    private static final String CLIENT_ID = "client.apps.googleusercontent.com";
    private static final String CERTIFICATE = "-----BEGIN CERTIFICATE-----\n"
            + "MIICrjCCAZYCCQCINy3lrksCDDANBgkqhkiG9w0BAQsFADAZMRcwFQYDVQQDDA5nb29nbGUtZml4dHVy"
            + "ZTAeFw0yNjEwMDgwNDI4NDRaFw0yNjEwMTAwNDI4NDRaMBkxFzAVBgNVBAMMDmdvb2dsZS1maXh0dXJl"
            + "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA1pf2FeRWvAbzH9kMMOKmY9QhPGVDe0Tpe8Eb"
            + "CAFfPdnEeG/IANv7uovASb8nv8ug7u9BoMfGohQZTDuy43wO5PWHuivgMiRQsZOdHEkG0AthpPWGrMVH"
            + "+fEv33sQi0Pgy56ItQHVnx+3Q+u8MHIc7f7VfOqGRZxw4f+16VWRzjKglhUsefgItxmpO0t8Z8Lzp/Qr"
            + "ZeCKejIksbR6VPMMeWmYTC/cSVXStJjSKPqzKNrmDZqZBWyKhtp25DBTe/lP9ud/LpQxBD9tSY2t+Vn8"
            + "0xaX8/0Zs7Kovb9nvsEc8abzGRAFgkD9h+yzoDDy83KWL0/9T0CC7QmIpSVQBbAjqwIDAQABMA0GCSqG"
            + "SIb3DQEBCwUAA4IBAQCfJZ13tzeMIjDnOqnExx+rztdGakHo4R5Ck0UclxAU+K19unF6v9mR/tYDuhWG"
            + "XaZYnhBOF7jY23Hk0qRgqdhOe2t0V4O3Sm6jAuadUpyunbFJWpBFFUzLS5/h/3IE+6xTAFOjE8GoFKxw"
            + "ia3zvaqGRyeUe5ph0iwf6MBvDWnBvmL1YQbFEJXsbkeXyto91G/50hDWVwnctMwX3MbUDbKG8jOb+tTE"
            + "OBYtpZHWqyJO/wGW0UzYcDhTZtyTE00OCLn9Oj05oWXU9bjUdWRR+OCMonESd1mUiaJdbmq2MMW0sbMQ"
            + "7CT7WKFB4IVTE/jSF1L6U1E/EOJZY8eXZC3HEl1+\n-----END CERTIFICATE-----";
    private static final String PRIVATE_KEY = "MIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQDWl/YV5Fa8BvMf2Qww4qZj1CE8ZUN7"
            + "ROl7wRsIAV892cR4b8gA2/u6i8BJvye/y6Du70Ggx8aiFBlMO7LjfA7k9Ye6K+AyJFCxk50cSQbQC2Gk"
            + "9YasxUf58S/fexCLQ+DLnoi1AdWfH7dD67wwchzt/tV86oZFnHDh/7XpVZHOMqCWFSx5+Ai3Gak7S3xn"
            + "wvOn9Ctl4Ip6MiSxtHpU8wx5aZhML9xJVdK0mNIo+rMo2uYNmpkFbIqG2nbkMFN7+U/2538ulDEEP21J"
            + "ja35WfzTFpfz/Rmzsqi9v2e+wRzxpvMZEAWCQP2H7LOgMPLzcpYvT/1PQILtCYilJVAFsCOrAgMBAAEC"
            + "ggEAR7tmPC0mvRWJoaS5CYJJ4mbfcUPcSdFgRsjnE0b6Ij+wCB49eeQPAm2CqmQmklssAZKimm8NO9KC"
            + "HlR6WMZ4aBqW8ymFeN1gx+szAmh6yYJ0cmLMUOZlR+xSd164ygS3mPj2c6MYWGeOqDqdnogWmYusq2Pt"
            + "3EkOBs2mbkf3RDhU86EhnQs7nYVLYSdgSPpH60xOr2ri1R2x2gu4UUulQVD/nsz1W4AaNcALcuINOALw"
            + "Kz878JXUfEq3LebFf3LWzVZxJ5HFmUNHo4mWXXyDUKwSemF1u2vbSbHc3OePr86SoByBZ6scAv2YZo1k"
            + "0RuhEekHGcMnL+6c7C/U4DbJAQKBgQD+TyM1QeaQ9GxKv0XuZDDxq+Xc00Jx4MbxfnOx5YuuJ2hG8qYg"
            + "H8TYMA5DjUAou257Gv7Gyq2Yx1aeAyYNoWNf9w58adKtKaRbe3N0q1acAChn4sti2vddIsfDFz82Z9GE"
            + "0n6AFUCr/i80I/tXWG7a5xWwONqjGAr4scwmaeMTgQKBgQDYBTk2ASuZ5b9L1CiYYAV/1V+U46DW3eoe"
            + "k+8zTSE/V4GU2VygSVWkRFA1LZKk9BCluZPTcmhpEeuxa7Q22MU9EKAnYUOiUXyGLI5JuO17PkhyY+ggr"
            + "5pAW3EZNfmsNeFSYqvR3zw5NQXl/bCnk9uQxlPhkbn9MoSTilrGQXZdKwKBgHC4sTl1CXbs8Gc9Wwjs"
            + "3gjxEcUM2yHQ6T23uB59SambDAyOl3Ybvsu4mUn1/R9Q3QqyD4Yb5lCW4tzNNnvKMlsiDgi1e02H7LMk"
            + "CCwJmi0xoLdTfqVFu2lL9lGSJ1G9ONBv4ORzByR1WYT6AflYWGKtFR70RG0QRiSv4naQbreBAoGBAKhb"
            + "odQSI24lHes2ZZEkPQT9QiojIiZz+9RrDWEZOtFIHOjqYwNVRFbrGuvnIcRHp3XR5YFFSFSjL+MuAt1A"
            + "IrDN9VPbvT+TbI6RyS9x3jxQNVxZuv9GfNytp76zT2xE7eAsoKbH6gLX7UnrZzOjy9rQh21lCuRn6+Wl"
            + "Tcv4FwzTAoGBAL2arSSkqIoWNX90+a9jwO9mPScuiMydDlmyQOLWSZowWPNFw0KeHnahQ93WTHWjUOHG"
            + "mszjVK9ZwZbp526c/bCrOBrRJh9dM+WUkOEZaV+sTHnamHP4o4Sy9Y79R8CzdX82M88C5KoMa80ohp/c"
            + "ngjYwzGS+1gd2R1K/5fJDRpq";

    @Test
    void aceitaTokenAssinadoComCertificadoLocalEExtraiIdentidade() {
        GoogleIdTokenVerifierAdapter.GoogleIdentity identidade = adapterComCertificadoLocal()
                .verificar(tokenValido(true, Instant.now().plusSeconds(300), "https://accounts.google.com", CLIENT_ID));

        assertThat(identidade.email()).isEqualTo("fixture@example.com");
        assertThat(identidade.nome()).isEqualTo("Fixture User");
        assertThat(identidade.emailVerificado()).isTrue();
    }

    @Test
    void rejeitaAudienceDiferente() {
        assertThatThrownBy(() -> adapterComCertificadoLocal()
                .verificar(tokenValido(true, Instant.now().plusSeconds(300), "https://accounts.google.com", "outro-client.apps.googleusercontent.com")))
                .isInstanceOf(InvalidGoogleTokenException.class);
    }

    @Test
    void rejeitaTokenExpirado() {
        assertThatThrownBy(() -> adapterComCertificadoLocal()
                .verificar(tokenValido(true, Instant.now().minusSeconds(600), "https://accounts.google.com", CLIENT_ID)))
                .isInstanceOf(InvalidGoogleTokenException.class);
    }

    @Test
    void rejeitaIssuerDiferente() {
        assertThatThrownBy(() -> adapterComCertificadoLocal()
                .verificar(tokenValido(true, Instant.now().plusSeconds(300), "https://issuer.example.com", CLIENT_ID)))
                .isInstanceOf(InvalidGoogleTokenException.class);
    }

    @Test
    void rejeitaAssinaturaInvalida() {
        String token = tokenValido(true, Instant.now().plusSeconds(300), "https://accounts.google.com", CLIENT_ID);
        int inicioAssinatura = token.lastIndexOf('.') + 1;
        char primeiroCaractere = token.charAt(inicioAssinatura);
        char caractereCorrompido = primeiroCaractere == 'A' ? 'B' : 'A';
        String assinaturaCorrompida = token.substring(0, inicioAssinatura)
                + caractereCorrompido
                + token.substring(inicioAssinatura + 1);

        assertThatThrownBy(() -> adapterComCertificadoLocal().verificar(assinaturaCorrompida))
                .isInstanceOf(InvalidGoogleTokenException.class);
    }

    @Test
    void rejeitaKidDesconhecido() {
        String token = Jwts.builder()
                .header().keyId("unknown-key").and()
                .issuer("https://accounts.google.com")
                .audience().add(CLIENT_ID).and()
                .subject("fixture-subject")
                .claim("email", "fixture@example.com")
                .claim("email_verified", true)
                .issuedAt(Date.from(Instant.now().minusSeconds(30)))
                .expiration(Date.from(Instant.now().plusSeconds(300)))
                .signWith(chaveDesconhecida(), Jwts.SIG.RS256)
                .compact();

        assertThatThrownBy(() -> adapterComCertificadoLocal().verificar(token))
                .isInstanceOf(InvalidGoogleTokenException.class);
    }

    @Test
    void preservaIndicadorDeEmailNaoVerificadoParaQueOCasoSejaRejeitadoPeloServico() {
        GoogleIdTokenVerifierAdapter.GoogleIdentity identidade = adapterComCertificadoLocal()
                .verificar(tokenValido(false, Instant.now().plusSeconds(300), "https://accounts.google.com", CLIENT_ID));

        assertThat(identidade.emailVerificado()).isFalse();
    }

    @Test
    void rejeitaQuandoClientIdNaoEstaConfigurado() {
        GoogleIdTokenVerifierAdapter adapter = new GoogleIdTokenVerifierAdapter("", transporte("{}", 200));

        assertThatThrownBy(() -> adapter.verificar("token-sintetico"))
                .isInstanceOf(InvalidGoogleTokenException.class)
                .hasMessageContaining("não está configurado");
    }

    @Test
    void traduzFalhaDoTransporteControlado() {
        GoogleIdTokenVerifierAdapter adapter = new GoogleIdTokenVerifierAdapter(
                CLIENT_ID, transporte("indisponivel", 503));

        assertThatThrownBy(() -> adapter.verificar(tokenValido(true, Instant.now().plusSeconds(300), "https://accounts.google.com", CLIENT_ID)))
                .isInstanceOf(InvalidGoogleTokenException.class)
                .hasMessageContaining("Falha ao validar token");
    }


    @Test
    void aceitaCertificadosReaisDoEndpointPadraoSemTrocarAUrlNaFixture() {
        GoogleIdTokenVerifierAdapter adapter = new GoogleIdTokenVerifierAdapter(CLIENT_ID, transporteComFormatosReais());
        String token = tokenValido(true, Instant.now().plusSeconds(300), "https://accounts.google.com", CLIENT_ID);
        org.assertj.core.api.Assertions.assertThatCode(() -> adapter.verificar(token)).doesNotThrowAnyException();
        assertThat(adapter.verificar(token)).isEqualTo(new GoogleIdTokenVerifierAdapter.GoogleIdentity(
                "fixture@example.com", "Fixture User", true));
        assertThat(adapter.verificar(token).email()).isEqualTo("fixture@example.com");
    }

    private MockHttpTransport transporteComFormatosReais() {
        String pem = "{\"fixture-key\":\"" + CERTIFICATE.replace("\n", "\\n") + "\"}";
        String jwks = documentoJwksDaMesmaChave();
        return new MockHttpTransport() {
            @Override
            public com.google.api.client.http.LowLevelHttpRequest buildRequest(String method, String url) throws IOException {
                String body;
                if ("https://www.googleapis.com/oauth2/v1/certs".equals(url)) {
                    body = pem;
                } else if ("https://www.googleapis.com/oauth2/v3/certs".equals(url)) {
                    body = jwks;
                } else {
                    throw new IOException("URL de certificados inesperada na fixture");
                }
                return new MockLowLevelHttpRequest(url).setResponse(new MockLowLevelHttpResponse()
                        .setStatusCode(200).addHeader("Cache-Control", "public, max-age=3600")
                        .setContent(body.getBytes(StandardCharsets.UTF_8)));
            }
        };
    }

    private String documentoJwksDaMesmaChave() {
        try {
            var cert = java.security.cert.CertificateFactory.getInstance("X.509").generateCertificate(
                    new java.io.ByteArrayInputStream(CERTIFICATE.getBytes(StandardCharsets.UTF_8)));
            var key = (java.security.interfaces.RSAPublicKey) cert.getPublicKey();
            var jwk = java.util.Map.of("kty", "RSA", "kid", "fixture-key", "alg", "RS256", "use", "sig",
                    "n", base64Unsigned(key.getModulus()), "e", base64Unsigned(key.getPublicExponent()));
            return new com.google.gson.Gson().toJson(java.util.Map.of("keys", java.util.List.of(jwk)));
        } catch (java.security.cert.CertificateException e) {
            throw new IllegalStateException("Certificado da fixture inválido", e);
        }
    }

    private String base64Unsigned(java.math.BigInteger value) {
        byte[] bytes = value.toByteArray();
        if (bytes[0] == 0) {
            bytes = java.util.Arrays.copyOfRange(bytes, 1, bytes.length);
        }
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private GoogleIdTokenVerifierAdapter adapterComCertificadoLocal() {
        String certsJson = "{\"fixture-key\":\"" + CERTIFICATE.replace("\n", "\\n") + "\"}";
        return new GoogleIdTokenVerifierAdapter(CLIENT_ID, transporte(certsJson, 200),
                "https://certs.fixture.test/oauth2/v1/certs");
    }

    private String tokenValido(boolean emailVerificado, Instant expiration, String issuer, String audience) {
        return Jwts.builder()
                .header().keyId("fixture-key").and()
                .issuer(issuer)
                .audience().add(audience).and()
                .subject("fixture-subject")
                .claim("email", "fixture@example.com")
                .claim("email_verified", emailVerificado)
                .claim("name", "Fixture User")
                .issuedAt(Date.from(Instant.now().minusSeconds(30)))
                .expiration(Date.from(expiration))
                .signWith(chavePrivada(), Jwts.SIG.RS256)
                .compact();
    }

    private PrivateKey chavePrivada() {
        try {
            return KeyFactory.getInstance("RSA").generatePrivate(
                    new PKCS8EncodedKeySpec(Base64.getDecoder().decode(PRIVATE_KEY)));
        } catch (Exception exception) {
            throw new IllegalStateException("Chave privada sintética inválida", exception);
        }
    }

    private PrivateKey chaveDesconhecida() {
        try {
            KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
            generator.initialize(2048);
            KeyPair keyPair = generator.generateKeyPair();
            return keyPair.getPrivate();
        } catch (Exception exception) {
            throw new IllegalStateException("Chave desconhecida sintética inválida", exception);
        }
    }

    private MockHttpTransport transporte(String body, int status) {
        return new MockHttpTransport.Builder()
                .setLowLevelHttpRequest(new MockLowLevelHttpRequest() {
                    @Override
                    public MockLowLevelHttpResponse execute() throws IOException {
                        return new MockLowLevelHttpResponse().setStatusCode(status)
                                .setContent(body.getBytes(StandardCharsets.UTF_8));
                    }
                })
                .build();
    }
}
