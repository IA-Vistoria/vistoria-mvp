package br.com.vistoriapredial.integration.vlm;

import br.com.vistoriapredial.storage.StorageService;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoria;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory.ObservacaoAchado;
import br.com.vistoriapredial.vistoria.application.analysis.ReferenciaAchado;
import br.com.vistoriapredial.vistoria.application.ia.EvidenciaAnaliseIa;
import br.com.vistoriapredial.vistoria.application.ia.SolicitacaoComparacaoIa;
import br.com.vistoriapredial.vistoria.domain.CategoriaEvidencia;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;

/** O VLM legado não ganha suporte fictício: anuncia incapacidade e não simula comparação textual. */
class VlmComparacaoCapacidadeTest {

    @Test
    void anunciaQueNaoSuportaComparacaoENaoCompara() {
        VlmIntegrationService service = new VlmIntegrationService(mock(StorageService.class), RestClient.create(), "chave");
        var original = new EvidenciaAnaliseIa(1L, 2L, "Sala", CategoriaEvidencia.VISAO_GERAL, "a.jpg", "image/jpeg");
        var detalhe = new EvidenciaAnaliseIa(2L, 2L, "Sala", CategoriaEvidencia.DETALHE, "b.jpg", "image/jpeg");
        var achado = new ObservacaoAchado("c", "a", "t", "d", "e", "i", AnaliseVistoria.GravidadeAchado.BAIXA,
                AnaliseVistoria.ConfiancaAchado.BAIXA, "r", "l", null, null);
        var pedido = new SolicitacaoComparacaoIa(1L, UUID.randomUUID(), new ReferenciaAchado(1L, 0, "f".repeat(64)), original, detalhe, achado);

        assertThat(service.suportaComparacao()).isFalse();
        assertThatThrownBy(() -> service.comparar(pedido)).isInstanceOf(UnsupportedOperationException.class);
    }
}
