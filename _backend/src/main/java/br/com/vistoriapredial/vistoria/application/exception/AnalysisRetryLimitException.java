package br.com.vistoriapredial.vistoria.application.exception;

public class AnalysisRetryLimitException extends RuntimeException {

    public AnalysisRetryLimitException() {
        super("Esta foto já foi analisada de novo 3 vezes. Remova e tire outra.");
    }

    public AnalysisRetryLimitException(String message) {
        super(message);
    }
}
