package br.com.vistoriapredial.vistoria.application.analysis;

import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory.ObservacaoImagem;
import br.com.vistoriapredial.vistoria.application.ia.CorrespondenciaRegiao;
import br.com.vistoriapredial.vistoria.application.ia.ResultadoComparacao;
import br.com.vistoriapredial.vistoria.application.ia.ResultadoComparacaoIa;
import br.com.vistoriapredial.vistoria.application.ia.SolicitacaoComparacaoIa;
import org.springframework.stereotype.Component;

import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;

/**
 * Valida a saída do provider contra o pedido e impede certeza automática:
 * identidade estrangeira é rejeitada (nunca normalizada para o alvo local);
 * detalhe insuficiente, região diferente/incerta ou reforço sem achado
 * relacionado viram INCONCLUSIVO, sem juntar achados. Uma confiança alta
 * inventada não contradiz esses limites.
 */
@Component
public class ResultadoComparacaoValidator {

    static final int MAX_LIMITACOES = 20;
    static final int MAX_TEXTO = 2_000;

    public ResultadoComparacaoIa validar(SolicitacaoComparacaoIa solicitacao, ResultadoComparacaoIa bruto) {
        if (bruto == null) {
            throw invalido("O provider não devolveu resultado.");
        }
        if (!Objects.equals(bruto.complementoId(), solicitacao.complementoId())) {
            throw invalido("O resultado pertence a outro complemento.");
        }
        if (!Objects.equals(bruto.origem(), solicitacao.origem())) {
            throw invalido("O resultado referencia outra origem ou outra análise.");
        }
        ObservacaoImagem observacao = bruto.observacaoDetalhe();
        if (observacao == null) {
            throw invalido("A observação do detalhe é obrigatória.");
        }
        if (!Objects.equals(observacao.storagePath(), solicitacao.detalhe().storagePath())) {
            throw invalido("O resultado referencia uma imagem diferente do detalhe enviado.");
        }
        if (bruto.correspondencia() == null || bruto.resultadoComparacao() == null) {
            throw invalido("Correspondência e resultado da comparação são obrigatórios.");
        }
        validarIndices(bruto.indicesAchadosRelacionados(), observacao.achados().size());
        validarLimitacoes(bruto.limitacoes());

        ResultadoComparacao resultado = bruto.resultadoComparacao();
        List<Integer> indices = bruto.indicesAchadosRelacionados();
        if (!sustentaConclusao(bruto, observacao, indices)) {
            resultado = ResultadoComparacao.INCONCLUSIVO;
            indices = List.of();
        }
        return new ResultadoComparacaoIa(bruto.complementoId(), bruto.origem(), observacao,
                bruto.correspondencia(), resultado, indices, bruto.limitacoes(), bruto.modelo(), bruto.versaoPrompt());
    }

    private boolean sustentaConclusao(ResultadoComparacaoIa bruto, ObservacaoImagem observacao, List<Integer> indices) {
        if (bruto.resultadoComparacao() == ResultadoComparacao.INCONCLUSIVO) {
            return false;
        }
        boolean qualidadeSuficiente = observacao.qualidade() == AnaliseVistoria.QualidadeEvidencia.SUFICIENTE;
        boolean mesmaRegiao = bruto.correspondencia() == CorrespondenciaRegiao.MESMA_REGIAO;
        if (!qualidadeSuficiente || !mesmaRegiao) {
            return false;
        }
        return switch (bruto.resultadoComparacao()) {
            case REFORCA_INDICIO -> !indices.isEmpty();
            case NAO_SUSTENTA_INDICIO -> indices.isEmpty();
            case INCONCLUSIVO -> false;
        };
    }

    private void validarIndices(List<Integer> indices, int totalAchados) {
        Set<Integer> vistos = new HashSet<>();
        for (Integer indice : indices) {
            if (indice == null || indice < 0 || indice >= totalAchados) {
                throw invalido("O índice de achado relacionado não existe no detalhe.");
            }
            if (!vistos.add(indice)) {
                throw invalido("Índices de achados relacionados duplicados.");
            }
        }
    }

    private void validarLimitacoes(List<String> limitacoes) {
        if (limitacoes.size() > MAX_LIMITACOES) {
            throw invalido("Limitações demais no resultado da comparação.");
        }
        for (String limitacao : limitacoes) {
            if (limitacao == null || limitacao.length() > MAX_TEXTO) {
                throw invalido("Limitação ausente ou longa demais no resultado da comparação.");
            }
        }
    }

    private static ResultadoComparacaoInvalidoException invalido(String mensagem) {
        return new ResultadoComparacaoInvalidoException(mensagem);
    }
}
