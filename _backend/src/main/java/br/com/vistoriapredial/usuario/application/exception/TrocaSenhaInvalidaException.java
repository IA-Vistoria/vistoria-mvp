package br.com.vistoriapredial.usuario.application.exception;

public class TrocaSenhaInvalidaException extends RuntimeException {
    private final String pointer;

    public TrocaSenhaInvalidaException(String message, String pointer) {
        super(message);
        this.pointer = pointer;
    }

    public String getPointer() {
        return pointer;
    }
}
