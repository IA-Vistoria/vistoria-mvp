package br.com.vistoriapredial.usuario.application.exception;

public class PasswordNotApplicableException extends RuntimeException {
    public PasswordNotApplicableException(String message) {
        super(message);
    }
}
