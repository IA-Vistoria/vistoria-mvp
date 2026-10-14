package br.com.vistoriapredial.vistoria.application;

import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoria;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory.ObservacaoAchado;
import br.com.vistoriapredial.vistoria.application.analysis.ReferenciaAchado;
import br.com.vistoriapredial.vistoria.application.analysis.ResultadoAnaliseCalculator;
import br.com.vistoriapredial.vistoria.application.analysis.ResultadoComparacaoValidator;
import br.com.vistoriapredial.vistoria.application.ia.CorrespondenciaRegiao;
import br.com.vistoriapredial.vistoria.application.ia.EvidenciaAnaliseIa;
import br.com.vistoriapredial.vistoria.application.ia.ResultadoComparacao;
import br.com.vistoriapredial.vistoria.application.ia.ResultadoComparacaoIa;
import br.com.vistoriapredial.vistoria.application.ia.SolicitacaoComparacaoIa;
import br.com.vistoriapredial.vistoria.domain.CategoriaEvidencia;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Clock;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Cenários determinísticos de comparação, escolhidos por fixture e não pelo número de uploads. */
class MockIaComparacaoTest {

    private final ObjectMapper mapper = new ObjectMapper();
    private final MockIaIntegrationService service = new MockIaIntegrationService(
            new AnaliseVistoriaDocumentFactory(mapper, new ResultadoAnaliseCalculator()), mapper, Clock.systemUTC());
    private final ResultadoComparacaoValidator validator = new ResultadoComparacaoValidator();

    private SolicitacaoComparacaoIa pedido(String detalhePath) {
        var original = new EvidenciaAnaliseIa(1L, 2L, "Sala", CategoriaEvidencia.VISAO_GERAL, "uploads/original.jpg", "image/jpeg");
        var detalhe = new EvidenciaAnaliseIa(2L, 2L, "Sala", CategoriaEvidencia.DETALHE, detalhePath, "image/jpeg");
        var achado = new ObservacaoAchado("Parede", "parede", "umidade", "Mancha", "Mancha", "Pode indicar umidade",
                AnaliseVistoria.GravidadeAchado.MEDIA, AnaliseVistoria.ConfiancaAchado.ALTA, "Conferir", "Topo", null, null);
        return new SolicitacaoComparacaoIa(9L, UUID.randomUUID(), new ReferenciaAchado(1L, 0, "a".repeat(64)), original, detalhe, achado);
    }

    private ResultadoComparacaoIa comparar(String path) {
        SolicitacaoComparacaoIa pedido = pedido(path);
        // Todo cenário do mock precisa passar pelo mesmo validador dos providers reais.
        return validator.validar(pedido, service.comparar(pedido));
    }

    @Test
    void anunciaSuporteECadaMarcadorProduzUmCenarioDistinto() {
        assertThat(service.suportaComparacao()).isTrue();

        ResultadoComparacaoIa reforca = comparar("uploads/comparacao-reforca.jpg");
        assertThat(reforca.resultadoComparacao()).isEqualTo(ResultadoComparacao.REFORCA_INDICIO);
        assertThat(reforca.correspondencia()).isEqualTo(CorrespondenciaRegiao.MESMA_REGIAO);
        assertThat(reforca.indicesAchadosRelacionados()).containsExactly(0);
        assertThat(reforca.observacaoDetalhe().achados()).hasSize(1);

        ResultadoComparacaoIa naoSustenta = comparar("uploads/comparacao-nao-sustenta.jpg");
        assertThat(naoSustenta.resultadoComparacao()).isEqualTo(ResultadoComparacao.NAO_SUSTENTA_INDICIO);
        assertThat(naoSustenta.indicesAchadosRelacionados()).isEmpty();
        assertThat(naoSustenta.observacaoDetalhe().achados()).isEmpty();

        ResultadoComparacaoIa inconclusivo = comparar("uploads/comparacao-inconclusivo.jpg");
        assertThat(inconclusivo.resultadoComparacao()).isEqualTo(ResultadoComparacao.INCONCLUSIVO);
        assertThat(inconclusivo.observacaoDetalhe().qualidade()).isEqualTo(AnaliseVistoria.QualidadeEvidencia.INSUFICIENTE);
        assertThat(inconclusivo.observacaoDetalhe().orientacaoNovaCaptura()).isNotBlank();

        ResultadoComparacaoIa outra = comparar("uploads/comparacao-outra-regiao.jpg");
        assertThat(outra.resultadoComparacao()).isEqualTo(ResultadoComparacao.INCONCLUSIVO);
        assertThat(outra.correspondencia()).isEqualTo(CorrespondenciaRegiao.OUTRA_REGIAO);
        assertThat(outra.indicesAchadosRelacionados()).isEmpty();
    }

    @Test
    void marcadorDeFalhaSimulaErroTecnicoDoProvider() {
        assertThatThrownBy(() -> service.comparar(pedido("uploads/comparacao-falha.jpg")))
                .isInstanceOf(IllegalStateException.class).hasMessageContaining("Falha simulada");
    }

    @Test
    void semMarcadorUsaOCenarioConfiguradoENuncaOContadorDeUploads() {
        ReflectionTestUtils.setField(service, "cenarioComparacao", "NAO_SUSTENTA_INDICIO");
        assertThat(comparar("uploads/qualquer-1.jpg").resultadoComparacao()).isEqualTo(ResultadoComparacao.NAO_SUSTENTA_INDICIO);
        assertThat(comparar("uploads/qualquer-2.jpg").resultadoComparacao()).isEqualTo(ResultadoComparacao.NAO_SUSTENTA_INDICIO);
        ReflectionTestUtils.setField(service, "cenarioComparacao", "INCONCLUSIVO");
        assertThat(comparar("uploads/qualquer-3.jpg").resultadoComparacao()).isEqualTo(ResultadoComparacao.INCONCLUSIVO);
    }

    @Test
    void cenarioConfiguradoDesconhecidoEhRejeitadoEmVezDeVirarOutro() {
        ReflectionTestUtils.setField(service, "cenarioComparacao", "TALVEZ");
        assertThatThrownBy(() -> service.comparar(pedido("uploads/qualquer.jpg")))
                .isInstanceOf(IllegalStateException.class).hasMessageContaining("Cenário de comparação");
    }

    @Test
    void identidadeDoResultadoVemDoPedido() {
        SolicitacaoComparacaoIa pedido = pedido("uploads/comparacao-reforca.jpg");
        ResultadoComparacaoIa r = service.comparar(pedido);
        assertThat(r.complementoId()).isEqualTo(pedido.complementoId());
        assertThat(r.origem()).isEqualTo(pedido.origem());
        assertThat(r.observacaoDetalhe().storagePath()).isEqualTo("uploads/comparacao-reforca.jpg");
        assertThat(r.modelo()).isEqualTo("fixture-visual-v2");
    }
}
