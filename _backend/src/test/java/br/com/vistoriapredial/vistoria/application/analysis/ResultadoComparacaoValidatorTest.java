package br.com.vistoriapredial.vistoria.application.analysis;

import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory.ObservacaoAchado;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory.ObservacaoImagem;
import br.com.vistoriapredial.vistoria.application.ia.CorrespondenciaRegiao;
import br.com.vistoriapredial.vistoria.application.ia.EvidenciaAnaliseIa;
import br.com.vistoriapredial.vistoria.application.ia.ResultadoComparacao;
import br.com.vistoriapredial.vistoria.application.ia.ResultadoComparacaoIa;
import br.com.vistoriapredial.vistoria.application.ia.SolicitacaoComparacaoIa;
import br.com.vistoriapredial.vistoria.domain.CategoriaEvidencia;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ResultadoComparacaoValidatorTest {

    private static final String HASH = "a".repeat(64);
    private final ResultadoComparacaoValidator validator = new ResultadoComparacaoValidator();
    private final UUID complementoId = UUID.randomUUID();
    private final ReferenciaAchado origem = new ReferenciaAchado(10L, 0, HASH);

    private ObservacaoAchado achado(String descricao, AnaliseVistoria.AreaMarcada area) {
        return new ObservacaoAchado("Parede", "parede", "umidade", descricao, "Mancha", "Pode indicar umidade",
                AnaliseVistoria.GravidadeAchado.MEDIA, AnaliseVistoria.ConfiancaAchado.ALTA,
                "Conferir", "Topo da parede", null, area);
    }

    private ObservacaoImagem detalhe(AnaliseVistoria.QualidadeEvidencia qualidade, int achados, AnaliseVistoria.AreaMarcada area) {
        List<ObservacaoAchado> lista = new java.util.ArrayList<>();
        for (int i = 0; i < achados; i++) lista.add(achado("Achado " + i, area));
        return new ObservacaoImagem("uploads/detalhe.jpg", qualidade, "Detalhe analisado", List.of("Somente visual"), null, lista);
    }

    private SolicitacaoComparacaoIa pedido() {
        EvidenciaAnaliseIa original = new EvidenciaAnaliseIa(10L, 1L, "Sala", CategoriaEvidencia.VISAO_GERAL, "uploads/original.jpg", "image/jpeg");
        EvidenciaAnaliseIa detalhe = new EvidenciaAnaliseIa(11L, 1L, "Sala", CategoriaEvidencia.DETALHE, "uploads/detalhe.jpg", "image/jpeg");
        return new SolicitacaoComparacaoIa(5L, complementoId, origem, original, detalhe, achado("Mancha original", null));
    }

    private ResultadoComparacaoIa bruto(ObservacaoImagem observacao, CorrespondenciaRegiao regiao,
            ResultadoComparacao resultado, List<Integer> indices) {
        return new ResultadoComparacaoIa(complementoId, origem, observacao, regiao, resultado, indices, List.of("Avaliação visual"), "m", "v1");
    }

    @Test
    void mesmaRegiaoComQualidadeSuficienteEIndiceValidoMantemReforco() {
        ResultadoComparacaoIa ok = validator.validar(pedido(), bruto(
                detalhe(AnaliseVistoria.QualidadeEvidencia.SUFICIENTE, 2, null),
                CorrespondenciaRegiao.MESMA_REGIAO, ResultadoComparacao.REFORCA_INDICIO, List.of(1)));

        assertThat(ok.resultadoComparacao()).isEqualTo(ResultadoComparacao.REFORCA_INDICIO);
        assertThat(ok.indicesAchadosRelacionados()).containsExactly(1);
        assertThat(ok.correspondencia()).isEqualTo(CorrespondenciaRegiao.MESMA_REGIAO);
    }

    @Test
    void detalheInsuficienteComAltaConfiancaNaoReforcaNemJuntaAchados() {
        ResultadoComparacaoIa r = validator.validar(pedido(), bruto(
                detalhe(AnaliseVistoria.QualidadeEvidencia.INSUFICIENTE, 1, null),
                CorrespondenciaRegiao.MESMA_REGIAO, ResultadoComparacao.REFORCA_INDICIO, List.of(0)));

        assertThat(r.resultadoComparacao()).isEqualTo(ResultadoComparacao.INCONCLUSIVO);
        assertThat(r.indicesAchadosRelacionados()).isEmpty();
    }

    @Test
    void outraRegiaoOuRegiaoIncertaNuncaReforcamNemDescartam() {
        for (CorrespondenciaRegiao regiao : List.of(CorrespondenciaRegiao.OUTRA_REGIAO, CorrespondenciaRegiao.INCERTA)) {
            for (ResultadoComparacao alegado : List.of(ResultadoComparacao.REFORCA_INDICIO, ResultadoComparacao.NAO_SUSTENTA_INDICIO)) {
                ResultadoComparacaoIa r = validator.validar(pedido(), bruto(
                        detalhe(AnaliseVistoria.QualidadeEvidencia.SUFICIENTE, 1, null), regiao, alegado, List.of(0)));
                assertThat(r.resultadoComparacao()).as("%s/%s", regiao, alegado).isEqualTo(ResultadoComparacao.INCONCLUSIVO);
                assertThat(r.indicesAchadosRelacionados()).isEmpty();
            }
        }
    }

    @Test
    void reforcoSemAchadoRelacionadoNoDetalheNaoSeSustenta() {
        ResultadoComparacaoIa r = validator.validar(pedido(), bruto(
                detalhe(AnaliseVistoria.QualidadeEvidencia.SUFICIENTE, 1, null),
                CorrespondenciaRegiao.MESMA_REGIAO, ResultadoComparacao.REFORCA_INDICIO, List.of()));

        assertThat(r.resultadoComparacao()).isEqualTo(ResultadoComparacao.INCONCLUSIVO);
    }

    @Test
    void naoSustentaIndicioMantemOriginalSemAchadosDoDetalheJuntados() {
        ResultadoComparacaoIa r = validator.validar(pedido(), bruto(
                detalhe(AnaliseVistoria.QualidadeEvidencia.SUFICIENTE, 0, null),
                CorrespondenciaRegiao.MESMA_REGIAO, ResultadoComparacao.NAO_SUSTENTA_INDICIO, List.of()));

        assertThat(r.resultadoComparacao()).isEqualTo(ResultadoComparacao.NAO_SUSTENTA_INDICIO);
        assertThat(r.indicesAchadosRelacionados()).isEmpty();
    }

    @Test
    void naoSustentaIndicioComAchadoRelacionadoEContraditorio() {
        ResultadoComparacaoIa r = validator.validar(pedido(), bruto(
                detalhe(AnaliseVistoria.QualidadeEvidencia.SUFICIENTE, 1, null),
                CorrespondenciaRegiao.MESMA_REGIAO, ResultadoComparacao.NAO_SUSTENTA_INDICIO, List.of(0)));

        assertThat(r.resultadoComparacao()).isEqualTo(ResultadoComparacao.INCONCLUSIVO);
        assertThat(r.indicesAchadosRelacionados()).isEmpty();
    }

    @Test
    void indicesForaDoIntervaloOuDuplicadosSaoRejeitados() {
        ObservacaoImagem obs = detalhe(AnaliseVistoria.QualidadeEvidencia.SUFICIENTE, 2, null);
        for (List<Integer> indices : List.of(List.of(2), List.of(-1), List.of(0, 0))) {
            assertThatThrownBy(() -> validator.validar(pedido(), bruto(obs,
                    CorrespondenciaRegiao.MESMA_REGIAO, ResultadoComparacao.REFORCA_INDICIO, indices)))
                    .as("%s", indices).isInstanceOf(ResultadoComparacaoInvalidoException.class);
        }
    }

    @Test
    void resultadoEstrangeiroEhRejeitadoENaoNormalizadoParaOAlvoLocal() {
        ObservacaoImagem obs = detalhe(AnaliseVistoria.QualidadeEvidencia.SUFICIENTE, 1, null);
        ResultadoComparacaoIa outroComplemento = new ResultadoComparacaoIa(UUID.randomUUID(), origem, obs,
                CorrespondenciaRegiao.MESMA_REGIAO, ResultadoComparacao.REFORCA_INDICIO, List.of(0), List.of(), "m", "v");
        ResultadoComparacaoIa outraOrigem = new ResultadoComparacaoIa(complementoId, new ReferenciaAchado(99L, 0, HASH), obs,
                CorrespondenciaRegiao.MESMA_REGIAO, ResultadoComparacao.REFORCA_INDICIO, List.of(0), List.of(), "m", "v");
        ResultadoComparacaoIa outroHash = new ResultadoComparacaoIa(complementoId, new ReferenciaAchado(10L, 0, "b".repeat(64)), obs,
                CorrespondenciaRegiao.MESMA_REGIAO, ResultadoComparacao.REFORCA_INDICIO, List.of(0), List.of(), "m", "v");
        ObservacaoImagem outroArquivo = new ObservacaoImagem("uploads/estrangeira.jpg", AnaliseVistoria.QualidadeEvidencia.SUFICIENTE,
                "Resumo", List.of(), null, List.of());
        ResultadoComparacaoIa imagemTrocada = bruto(outroArquivo, CorrespondenciaRegiao.MESMA_REGIAO, ResultadoComparacao.INCONCLUSIVO, List.of());

        for (ResultadoComparacaoIa invalido : List.of(outroComplemento, outraOrigem, outroHash, imagemTrocada)) {
            assertThatThrownBy(() -> validator.validar(pedido(), invalido)).isInstanceOf(ResultadoComparacaoInvalidoException.class);
        }
    }

    @Test
    void camposObrigatoriosAusentesOuLimitesExcedidosSaoRejeitados() {
        ObservacaoImagem obs = detalhe(AnaliseVistoria.QualidadeEvidencia.SUFICIENTE, 1, null);
        assertThatThrownBy(() -> validator.validar(pedido(), bruto(obs, null, ResultadoComparacao.INCONCLUSIVO, List.of())))
                .isInstanceOf(ResultadoComparacaoInvalidoException.class);
        assertThatThrownBy(() -> validator.validar(pedido(), bruto(obs, CorrespondenciaRegiao.INCERTA, null, List.of())))
                .isInstanceOf(ResultadoComparacaoInvalidoException.class);
        assertThatThrownBy(() -> validator.validar(pedido(), bruto(null, CorrespondenciaRegiao.INCERTA, ResultadoComparacao.INCONCLUSIVO, List.of())))
                .isInstanceOf(ResultadoComparacaoInvalidoException.class);
        ResultadoComparacaoIa gigante = new ResultadoComparacaoIa(complementoId, origem, obs, CorrespondenciaRegiao.INCERTA,
                ResultadoComparacao.INCONCLUSIVO, List.of(), List.of("x".repeat(2_001)), "m", "v");
        assertThatThrownBy(() -> validator.validar(pedido(), gigante)).isInstanceOf(ResultadoComparacaoInvalidoException.class);
        ResultadoComparacaoIa muitas = new ResultadoComparacaoIa(complementoId, origem, obs, CorrespondenciaRegiao.INCERTA,
                ResultadoComparacao.INCONCLUSIVO, List.of(), java.util.Collections.nCopies(21, "limite"), "m", "v");
        assertThatThrownBy(() -> validator.validar(pedido(), muitas)).isInstanceOf(ResultadoComparacaoInvalidoException.class);
    }

    @Test
    void areaMarcadaForaDeZeroAUmNaoEhPreservada() {
        ObservacaoImagem obs = detalhe(AnaliseVistoria.QualidadeEvidencia.SUFICIENTE, 1, new AnaliseVistoria.AreaMarcada(1.5, 0.2, 0.3, 0.4));
        ResultadoComparacaoIa r = validator.validar(pedido(), bruto(obs,
                CorrespondenciaRegiao.MESMA_REGIAO, ResultadoComparacao.REFORCA_INDICIO, List.of(0)));

        assertThat(r.observacaoDetalhe().achados().get(0).areaMarcada()).isNull();
    }

    @Test
    void pedidoExigeImagensDistintasDoMesmoAmbienteEOrigemDaOriginal() {
        EvidenciaAnaliseIa a = new EvidenciaAnaliseIa(10L, 1L, "Sala", CategoriaEvidencia.VISAO_GERAL, "uploads/a.jpg", "image/jpeg");
        EvidenciaAnaliseIa outroAmbiente = new EvidenciaAnaliseIa(11L, 2L, "Cozinha", CategoriaEvidencia.DETALHE, "uploads/b.jpg", "image/jpeg");
        assertThatThrownBy(() -> new SolicitacaoComparacaoIa(5L, complementoId, origem, a, a, achado("x", null)))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new SolicitacaoComparacaoIa(5L, complementoId, origem, a, outroAmbiente, achado("x", null)))
                .isInstanceOf(IllegalArgumentException.class);
        EvidenciaAnaliseIa d = new EvidenciaAnaliseIa(11L, 1L, "Sala", CategoriaEvidencia.DETALHE, "uploads/b.jpg", "image/jpeg");
        assertThatThrownBy(() -> new SolicitacaoComparacaoIa(5L, complementoId, new ReferenciaAchado(77L, 0, HASH), a, d, achado("x", null)))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
