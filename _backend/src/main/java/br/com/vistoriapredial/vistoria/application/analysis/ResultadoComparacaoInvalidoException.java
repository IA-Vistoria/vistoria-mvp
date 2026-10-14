package br.com.vistoriapredial.vistoria.application.analysis;

/** O provider devolveu um resultado de comparação que não confere com o pedido. */
public class ResultadoComparacaoInvalidoException extends RuntimeException {

    public ResultadoComparacaoInvalidoException(String message) {
        super(message);
    }
}
