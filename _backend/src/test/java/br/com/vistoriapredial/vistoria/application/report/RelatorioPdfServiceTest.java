package br.com.vistoriapredial.vistoria.application.report;

import br.com.vistoriapredial.storage.StorageService;
import br.com.vistoriapredial.storage.StoredFile;
import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.vistoria.application.analysis.PreLaudoParser;
import br.com.vistoriapredial.vistoria.application.review.RevisaoAchadoStore;
import br.com.vistoriapredial.vistoria.domain.AmbienteVistoria;
import br.com.vistoriapredial.vistoria.domain.CategoriaEvidencia;
import br.com.vistoriapredial.vistoria.domain.ImagemVistoria;
import br.com.vistoriapredial.vistoria.domain.TipoAmbiente;
import br.com.vistoriapredial.vistoria.domain.TipoImovel;
import br.com.vistoriapredial.vistoria.domain.Vistoria;
import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import br.com.vistoriapredial.vistoria.web.VistoriaResponseMapper;
import com.fasterxml.jackson.databind.json.JsonMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

class RelatorioPdfServiceTest {

    @Mock
    private StorageService storageService;

    private RelatorioPdfService pdfService;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
        var objectMapper = JsonMapper.builder().findAndAddModules().build();
        VistoriaResponseMapper responseMapper = new VistoriaResponseMapper(
                new PreLaudoParser(objectMapper), new RevisaoAchadoStore(objectMapper));
        pdfService = new RelatorioPdfService(responseMapper, storageService);
    }

    @Test
    void deveGerarPdfValidoComAchadoEFotoEmbutida() {
        Vistoria vistoria = vistoriaComAchado();
        byte[] fakeJpeg = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0x00, 0x01, 0x02};
        when(storageService.load("uploads/banheiro.webp")).thenReturn(
                new StoredFile(new ByteArrayResource(fakeJpeg), MediaType.IMAGE_JPEG, fakeJpeg.length));

        byte[] pdf = pdfService.gerar(vistoria);

        assertThat(pdf).isNotEmpty();
        assertThat(assinaturaPdf(pdf)).isEqualTo("%PDF");
    }

    @Test
    void deveGerarPdfMesmoQuandoFotoNaoEstaMaisDisponivel() {
        Vistoria vistoria = vistoriaComAchado();
        when(storageService.load(any())).thenThrow(new RuntimeException("arquivo não encontrado"));

        byte[] pdf = pdfService.gerar(vistoria);

        assertThat(pdf).isNotEmpty();
        assertThat(assinaturaPdf(pdf)).isEqualTo("%PDF");
    }

    @Test
    void deveGerarPdfParaVistoriaSemAnaliseAinda() {
        Vistoria vistoria = new Vistoria();
        vistoria.setCliente(clienteDeTeste());
        vistoria.setStatus(VistoriaStatus.EM_RASCUNHO);
        vistoria.setEndereco("Rua Sem Análise, 1");
        AmbienteVistoria ambiente = AmbienteVistoria.criar(TipoAmbiente.SALA, "Sala", 0);
        vistoria.configurarRoteiro(TipoImovel.APARTAMENTO, List.of(ambiente));

        byte[] pdf = pdfService.gerar(vistoria);

        assertThat(pdf).isNotEmpty();
        assertThat(assinaturaPdf(pdf)).isEqualTo("%PDF");
    }

    private String assinaturaPdf(byte[] pdf) {
        return new String(pdf, 0, 4, StandardCharsets.ISO_8859_1);
    }

    private Usuario clienteDeTeste() {
        Usuario cliente = new Usuario("Cliente Teste", "cliente@teste.com", "hash", PerfilEnum.ROLE_CLIENTE, null);
        ReflectionTestUtils.setField(cliente, "id", 1L);
        return cliente;
    }

    private Vistoria vistoriaComAchado() {
        Vistoria vistoria = new Vistoria();
        vistoria.setCliente(clienteDeTeste());
        vistoria.setStatus(VistoriaStatus.RELATORIO_DISPONIVEL);
        vistoria.setEndereco("Rua das Flores, 100");
        AmbienteVistoria ambiente = AmbienteVistoria.criar(TipoAmbiente.BANHEIRO, "Banheiro", 0);
        vistoria.configurarRoteiro(TipoImovel.APARTAMENTO, List.of(ambiente));
        ReflectionTestUtils.setField(ambiente, "id", 8L);
        ImagemVistoria imagem = new ImagemVistoria(
                vistoria, ambiente, CategoriaEvidencia.VISAO_GERAL,
                "uploads/banheiro.webp", LocalDateTime.of(2026, 9, 30, 19, 50));
        ReflectionTestUtils.setField(imagem, "id", 31L);
        vistoria.getImagens().add(imagem);
        vistoria.setPreLaudoIa(analiseV2Valida());
        return vistoria;
    }

    private String analiseV2Valida() {
        return """
                {
                  "version": 2,
                  "execution": {
                    "provider": "oci",
                    "model": "google.gemini-2.5-flash",
                    "promptVersion": "vistoria-visual-v2",
                    "analysisId": "ana-7",
                    "completedAt": "2026-09-30T20:00:00Z"
                  },
                  "images": [{
                    "imageId": 31,
                    "storagePath": "uploads/banheiro.webp",
                    "environment": {"id": 8, "name": "Banheiro", "category": "VISAO_GERAL"},
                    "imageQuality": "SUFICIENTE",
                    "summary": "Mofo aparente na parede do banheiro.",
                    "limitations": ["Sem medição de umidade."],
                    "captureGuidance": null,
                    "findings": [{
                      "criterion": "Integridade aparente da parede",
                      "area": "parede",
                      "type": "mofo_aparente",
                      "description": "Manchas escuras e material pulverulento.",
                      "evidence": "Distribuição extensa na superfície visível.",
                      "impact": "Pode indicar umidade persistente.",
                      "severity": "ALTA",
                      "confidence": "ALTA",
                      "recommendation": "Solicitar avaliação presencial da origem da umidade.",
                      "location": "parede ao lado da porta"
                    }]
                  }],
                  "environments": [{
                    "id": 8,
                    "name": "Banheiro",
                    "result": "NAO_APROVADO",
                    "resultReason": "Informado pelo modelo e validado localmente."
                  }],
                  "overallResult": "NAO_APROVADO",
                  "overallReason": "Informado pelo modelo e validado localmente."
                }
                """;
    }
}
