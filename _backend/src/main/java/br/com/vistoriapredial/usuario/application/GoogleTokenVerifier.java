package br.com.vistoriapredial.usuario.application;

/**
 * Porta para validação de id_token do Google (Sign in with Google).
 * Implementação concreta: br.com.vistoriapredial.integration.google.
 */
public interface GoogleTokenVerifier {

    /**
     * Valida assinatura, emissor e audiência do id_token.
     *
     * @throws br.com.vistoriapredial.usuario.application.exception.InvalidGoogleTokenException
     *         se o token for inválido, expirado ou de outra aplicação.
     */
    GoogleIdentity verificar(String idToken);

    record GoogleIdentity(String email, String nome, boolean emailVerificado) {
    }
}
