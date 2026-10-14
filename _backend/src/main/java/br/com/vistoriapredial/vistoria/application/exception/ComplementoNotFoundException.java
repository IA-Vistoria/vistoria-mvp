package br.com.vistoriapredial.vistoria.application.exception;

public class ComplementoNotFoundException extends RuntimeException {

    public ComplementoNotFoundException() {
        super("O esclarecimento solicitado não foi encontrado nesta vistoria.");
    }
}
