package br.com.vistoriapredial.vistoria.application;

import br.com.vistoriapredial.vistoria.application.ia.EvidenciaAnaliseIa;
import br.com.vistoriapredial.vistoria.application.ia.SolicitacaoAnaliseIa;

public interface IaIntegrationService {

    String analisar(SolicitacaoAnaliseIa solicitacao);

    /**
     * Analisa uma única evidência (uma chamada ao provedor), retornando o
     * resultado serializado como {@link br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory.ObservacaoImagem}.
     * Usado pela análise incremental (disparada no upload de cada foto),
     * permitindo que a montagem final reaproveite o que já foi calculado em
     * vez de reprocessar tudo de uma vez no envio da vistoria.
     */
    String analisarImagem(Long vistoriaId, EvidenciaAnaliseIa evidencia);

    default String provedor() {
        return "nao_informado";
    }

    default String modelo() {
        return "nao_informado";
    }

    default String versaoPrompt() {
        return "nao_informado";
    }
}
