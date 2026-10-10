package br.com.vistoriapredial.vistoria.application.exception;

public class RelatorioNaoFormalizadoException extends RuntimeException {

    public RelatorioNaoFormalizadoException() {
        super("O relatório só fica disponível depois de formalizado.");
    }
}
