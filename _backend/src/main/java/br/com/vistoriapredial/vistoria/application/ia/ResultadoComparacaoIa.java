package br.com.vistoriapredial.vistoria.application.ia;

import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory.ObservacaoImagem;
import br.com.vistoriapredial.vistoria.application.analysis.ReferenciaAchado;

import java.util.List;
import java.util.UUID;

/**
 * Resultado da comparação devolvido pelo provider; só vale depois de passar por
 * {@code ResultadoComparacaoValidator}. {@code indicesAchadosRelacionados}
 * referem-se aos achados do DETALHE ligados ao ponto de origem.
 */
public record ResultadoComparacaoIa(
        UUID complementoId,
        ReferenciaAchado origem,
        ObservacaoImagem observacaoDetalhe,
        CorrespondenciaRegiao correspondencia,
        ResultadoComparacao resultadoComparacao,
        List<Integer> indicesAchadosRelacionados,
        List<String> limitacoes,
        String modelo,
        String versaoPrompt) {

    public ResultadoComparacaoIa {
        indicesAchadosRelacionados = indicesAchadosRelacionados == null ? List.of() : List.copyOf(indicesAchadosRelacionados);
        limitacoes = limitacoes == null ? List.of() : List.copyOf(limitacoes);
    }
}
