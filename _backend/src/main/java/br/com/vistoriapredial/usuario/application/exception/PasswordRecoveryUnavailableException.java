package br.com.vistoriapredial.usuario.application.exception;

public class PasswordRecoveryUnavailableException extends RuntimeException {
    public PasswordRecoveryUnavailableException() {
        super("Password recovery mail delivery is unavailable");
    }
}
