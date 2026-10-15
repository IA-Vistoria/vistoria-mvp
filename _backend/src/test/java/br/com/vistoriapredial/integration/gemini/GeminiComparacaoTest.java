package br.com.vistoriapredial.integration.gemini;

import br.com.vistoriapredial.storage.StorageService;
import br.com.vistoriapredial.storage.StoredFile;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoria;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory.ObservacaoAchado;
import br.com.vistoriapredial.vistoria.application.analysis.ReferenciaAchado;
import br.com.vistoriapredial.vistoria.application.analysis.ResultadoAnaliseCalculator;
import br.com.vistoriapredial.vistoria.application.ia.ComparacaoVisualContract;
import br.com.vistoriapredial.vistoria.application.ia.EvidenciaAnaliseIa;
import br.com.vistoriapredial.vistoria.application.ia.ResultadoComparacao;
import br.com.vistoriapredial.vistoria.application.ia.ResultadoComparacaoIa;
import br.com.vistoriapredial.vistoria.application.ia.SolicitacaoComparacaoIa;
import br.com.vistoriapredial.vistoria.domain.CategoriaEvidencia;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.containsString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

/** Comparação original + detalhe no Gemini: uma requisição, papéis explícitos, sem rede real. */
class GeminiComparacaoTest {

    private static final String HASH = "d".repeat(64);
    private final ObjectMapper mapper = new ObjectMapper();
    private final UUID complementoId = UUID.randomUUID();
    private MockRestServiceServer server;
    private GeminiIntegrationService service;

    @BeforeEach
    void setup() throws Exception {
        var properties = new GeminiProperties("chave-ficticia", "gemini-3.8-flash", 5000, 30000, 2, 0);
        var builder = RestClient.builder().baseUrl(GeminiConfiguration.API_URL).defaultHeader("x-goog-api-key", properties.apiKey());
        server = MockRestServiceServer.bindTo(builder).build();
        var storage = mock(StorageService.class);
        var bytes = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(20, 10, BufferedImage.TYPE_INT_RGB), "jpg", bytes);
        for (String path : List.of("original.jpg", "detalhe.jpg")) {
            when(storage.load(path)).thenReturn(new StoredFile(new ByteArrayResource(bytes.toByteArray()), MediaType.IMAGE_JPEG, bytes.size()));
        }
        service = new GeminiIntegrationService(storage, mapper,
                new AnaliseVistoriaDocumentFactory(mapper, new ResultadoAnaliseCalculator()),
                Clock.systemUTC(), properties, builder.build());
    }

    private SolicitacaoComparacaoIa pedido() {
        var original = new EvidenciaAnaliseIa(1L, 2L, "Sala", CategoriaEvidencia.VISAO_GERAL, "original.jpg", "image/jpeg");
        var detalhe = new EvidenciaAnaliseIa(2L, 2L, "Sala", CategoriaEvidencia.DETALHE, "detalhe.jpg", "image/jpeg");
        var achado = new ObservacaoAchado("Parede", "parede", "umidade", "Mancha escura", "Mancha", "Pode indicar umidade",
                AnaliseVistoria.GravidadeAchado.MEDIA, AnaliseVistoria.ConfiancaAchado.ALTA, "Conferir", "Topo", null, null);
        return new SolicitacaoComparacaoIa(9L, complementoId, new ReferenciaAchado(1L, 0, HASH), original, detalhe, achado);
    }

    private String resposta(String json) throws Exception {
        return mapper.writeValueAsString(Map.of("candidates", List.of(Map.of(
                "finishReason", "STOP", "content", Map.of("parts", List.of(Map.of("text", json)))))));
    }

    private String reforca() {
        return """
                {"correspondencia":"MESMA_REGIAO","resultadoComparacao":"REFORCA_INDICIO","indicesAchadosRelacionados":[0],
                 "limitacoes":["Somente visual"],"detalhe":{"qualidade":"SUFICIENTE","resumo":"Mancha de perto","limitacoes":[],
                 "orientacaoNovaCaptura":null,"elementosVisiveis":[],"achados":[{"criterio":"Parede","area":"parede","tipo":"umidade",
                 "descricao":"Mancha","evidencia":"Borda","impacto":"Umidade","gravidade":"MEDIA","confianca":"MEDIA",
                 "recomendacao":"Conferir","localizacao":"Topo"}]}}
                """;
    }

    @Test
    void comparacaoTambemUsaTemperaturaBaixa() throws Exception {
        server.expect(requestTo(GeminiConfiguration.API_URL + "/models/gemini-3.8-flash:generateContent"))
                .andExpect(jsonPath("$.generationConfig.temperature").value(org.hamcrest.Matchers.lessThanOrEqualTo(0.2)))
                .andRespond(withSuccess(resposta(reforca()), MediaType.APPLICATION_JSON));
        service.comparar(pedido());
        server.verify();
    }

    @Test
    void suportaComparacaoEEnviaUmaUnicaRequisicaoComDuasImagensRotuladas() throws Exception {
        server.expect(requestTo(GeminiConfiguration.API_URL + "/models/gemini-3.8-flash:generateContent"))
                .andExpect(header("x-goog-api-key", "chave-ficticia"))
                .andExpect(jsonPath("$.contents[0].parts.length()").value(5))
                .andExpect(jsonPath("$.contents[0].parts[0].text").value(containsString(HASH)))
                .andExpect(jsonPath("$.contents[0].parts[0].text").value(containsString(complementoId.toString())))
                .andExpect(jsonPath("$.contents[0].parts[1].text").value(containsString(ComparacaoVisualContract.PAPEL_ORIGINAL)))
                .andExpect(jsonPath("$.contents[0].parts[2].inlineData.mimeType").value("image/jpeg"))
                .andExpect(jsonPath("$.contents[0].parts[3].text").value(containsString(ComparacaoVisualContract.PAPEL_DETALHE)))
                .andExpect(jsonPath("$.contents[0].parts[4].inlineData.mimeType").value("image/jpeg"))
                .andExpect(jsonPath("$.systemInstruction.parts[0].text").value(containsString("ORIGINAL")))
                .andExpect(jsonPath("$.systemInstruction.parts[0].text").value(containsString("DETALHE")))
                .andExpect(jsonPath("$.generationConfig.responseMimeType").value("application/json"))
                .andRespond(withSuccess(resposta(reforca()), MediaType.APPLICATION_JSON));

        ResultadoComparacaoIa resultado = service.comparar(pedido());

        assertThat(service.suportaComparacao()).isTrue();
        assertThat(resultado.resultadoComparacao()).isEqualTo(ResultadoComparacao.REFORCA_INDICIO);
        assertThat(resultado.complementoId()).isEqualTo(complementoId);
        assertThat(resultado.origem().analiseHash()).isEqualTo(HASH);
        assertThat(resultado.versaoPrompt()).isEqualTo(ComparacaoVisualContract.PROMPT_VERSION);
        assertThat(resultado.modelo()).isEqualTo("gemini-3.8-flash");
        server.verify();
    }

    @Test
    void respostaInvalidaViraFalhaDeContratoSemSegundaTentativaDeLeitura() throws Exception {
        server.expect(anything()).andRespond(withSuccess(resposta("não é json"), MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> service.comparar(pedido()))
                .isInstanceOf(GeminiIntegrationException.class)
                .extracting(e -> ((GeminiIntegrationException) e).category()).isEqualTo("IA_INVALID_RESPONSE");
        server.verify();
    }

    @Test
    void erroDeAutenticacaoNaoTentaDeNovo() {
        server.expect(anything()).andRespond(withStatus(org.springframework.http.HttpStatus.UNAUTHORIZED));

        assertThatThrownBy(() -> service.comparar(pedido()))
                .isInstanceOf(GeminiIntegrationException.class)
                .extracting(e -> ((GeminiIntegrationException) e).category()).isEqualTo("IA_AUTHENTICATION");
        server.verify();
    }
}
