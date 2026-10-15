package br.com.vistoriapredial.vistoria.application.ia;

/**
 * Porta separada da análise por foto: comparar original e detalhe na mesma
 * requisição. Providers sem suporte mantêm os defaults, sem simular comparação
 * por duas análises independentes. Não acessa storage nem usa texto do provider
 * como comando.
 */
public interface ComparacaoEvidenciasIa {

    default boolean suportaComparacao() {
        return false;
    }

    default ResultadoComparacaoIa comparar(SolicitacaoComparacaoIa solicitacao) {
        throw new UnsupportedOperationException("Comparação indisponível");
    }
}
