package br.com.vistoriapredial.vistoria.application.ia;

import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory.ObservacaoAchado;
import br.com.vistoriapredial.vistoria.application.analysis.ReferenciaAchado;

import java.util.Objects;
import java.util.UUID;

/**
 * Pedido de comparação: uma única requisição ao provider com as duas imagens em
 * papéis distintos (ORIGINAL e DETALHE) e um achado-alvo. O provider não escolhe
 * o alvo nem o grupo.
 */
public record SolicitacaoComparacaoIa(
        Long vistoriaId,
        UUID complementoId,
        ReferenciaAchado origem,
        EvidenciaAnaliseIa original,
        EvidenciaAnaliseIa detalhe,
        ObservacaoAchado achadoOriginal) {

    public SolicitacaoComparacaoIa {
        if (vistoriaId == null || complementoId == null || origem == null
                || original == null || detalhe == null || achadoOriginal == null) {
            throw new IllegalArgumentException("A comparação exige vistoria, complemento, origem, duas imagens e o achado.");
        }
        if (Objects.equals(original.imagemId(), detalhe.imagemId())) {
            throw new IllegalArgumentException("Original e detalhe devem ser imagens distintas.");
        }
        if (!Objects.equals(original.ambienteId(), detalhe.ambienteId())) {
            throw new IllegalArgumentException("Original e detalhe devem ser do mesmo ambiente.");
        }
        if (origem.imagemId() != original.imagemId()) {
            throw new IllegalArgumentException("A origem deve referenciar a imagem original.");
        }
    }
}
