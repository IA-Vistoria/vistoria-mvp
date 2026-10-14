package br.com.vistoriapredial.vistoria.application.exception;

/** Conflito de estado do complemento fotográfico (chave reutilizada, origem já ativa, foto vinculada...). */
public class ComplementoConflictException extends RuntimeException {

    public ComplementoConflictException(String message) {
        super(message);
    }
}
