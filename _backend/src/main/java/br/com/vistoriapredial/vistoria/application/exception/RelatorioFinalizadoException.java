package br.com.vistoriapredial.vistoria.application.exception;

public class RelatorioFinalizadoException extends RuntimeException {

    public RelatorioFinalizadoException() {
        super("Este relatório já foi formalizado e não pode mais ser alterado.");
    }

    public RelatorioFinalizadoException(String message) {
        super(message);
    }
}
