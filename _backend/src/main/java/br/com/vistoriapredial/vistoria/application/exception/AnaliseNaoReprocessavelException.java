package br.com.vistoriapredial.vistoria.application.exception;

public class AnaliseNaoReprocessavelException extends RuntimeException {

    public AnaliseNaoReprocessavelException() {
        super("Só é possível pedir nova análise de uma foto cuja análise falhou.");
    }
}
