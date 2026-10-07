package br.com.vistoriapredial.usuario.domain;

/**
 * Origem da autenticação da conta. Contas GOOGLE não possuem senha local
 * (ver Usuario#senha) e autenticam exclusivamente via id_token do Google.
 */
public enum AuthProviderEnum {
    LOCAL,
    GOOGLE
}
