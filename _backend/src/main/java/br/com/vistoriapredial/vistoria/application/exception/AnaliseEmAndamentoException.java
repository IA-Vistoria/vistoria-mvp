package br.com.vistoriapredial.vistoria.application.exception;

public class AnaliseEmAndamentoException extends RuntimeException {

    public AnaliseEmAndamentoException() {
        super("Aguarde a análise terminar para excluir a vistoria.");
    }

    public AnaliseEmAndamentoException(String message) {
        super(message);
    }
}
