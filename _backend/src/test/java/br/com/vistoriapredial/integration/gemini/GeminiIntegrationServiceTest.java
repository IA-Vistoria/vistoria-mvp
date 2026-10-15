package br.com.vistoriapredial.integration.gemini;

import br.com.vistoriapredial.storage.StorageService;
import br.com.vistoriapredial.storage.StoredFile;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory;
import br.com.vistoriapredial.vistoria.application.analysis.ResultadoAnaliseCalculator;
import br.com.vistoriapredial.vistoria.application.ia.EvidenciaAnaliseIa;
import br.com.vistoriapredial.vistoria.domain.CategoriaEvidencia;
import br.com.vistoriapredial.vistoria.domain.TipoAmbiente;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.time.Clock;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.allOf;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.lessThanOrEqualTo;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

class GeminiIntegrationServiceTest {
    private final ObjectMapper mapper = new ObjectMapper();
    private MockRestServiceServer server;
    private GeminiIntegrationService service;
    private final EvidenciaAnaliseIa evidencia = new EvidenciaAnaliseIa(
            1L, 2L, "Sala", CategoriaEvidencia.VISAO_GERAL, "sala.jpg", "image/jpeg");

    @BeforeEach
    void setup() throws Exception {
        var properties = new GeminiProperties("chave-ficticia", "gemini-3.8-flash", 5000, 30000, 2, 0);
        var builder = RestClient.builder().baseUrl(GeminiConfiguration.API_URL)
                .defaultHeader("x-goog-api-key", properties.apiKey());
        server = MockRestServiceServer.bindTo(builder).build();
        var storage = mock(StorageService.class);
        var bytes = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(20, 10, BufferedImage.TYPE_INT_RGB), "jpg", bytes);
        when(storage.load("sala.jpg")).thenReturn(new StoredFile(
                new ByteArrayResource(bytes.toByteArray()), MediaType.IMAGE_JPEG, bytes.size()));
        service = new GeminiIntegrationService(storage, mapper,
                new AnaliseVistoriaDocumentFactory(mapper, new ResultadoAnaliseCalculator()),
                Clock.systemUTC(), properties, builder.build());
    }

    @Test
    void enviaChaveSomenteNoHeaderEValidaObservacao() throws Exception {
        server.expect(requestTo(GeminiConfiguration.API_URL + "/models/gemini-3.8-flash:generateContent"))
                .andExpect(header("x-goog-api-key", "chave-ficticia"))
                .andExpect(jsonPath("$.generationConfig.responseMimeType").value("application/json"))
                .andExpect(jsonPath("$.generationConfig.responseSchema").doesNotExist())
                .andExpect(jsonPath("$.contents[0].parts[1].inlineData.mimeType").value("image/jpeg"))
                .andRespond(withSuccess(resposta("STOP", valido()), MediaType.APPLICATION_JSON));
        var resultado = mapper.readTree(service.analisarImagem(3L, evidencia));
        assertThat(resultado.path("storagePath").asText()).isEqualTo("sala.jpg");
        assertThat(resultado.path("qualidade").asText()).isEqualTo("SUFICIENTE");
        assertThat(resultado.path("achados").size()).isZero();
        assertThat(resultado.path("modelo").asText()).isEqualTo("gemini-3.8-flash");
        assertThat(service.provedor()).isEqualTo("gemini");
        server.verify();
    }

    @Test
    void enviaElementoAlvoNoContextoControladoPeloAplicativo() throws Exception {
        EvidenciaAnaliseIa evidenciaComAlvo = new EvidenciaAnaliseIa(
                1L, 2L, "Sala", CategoriaEvidencia.DETALHE, "sala.jpg", "image/jpeg",
                TipoAmbiente.SALA, null, null, null, null,
                new EvidenciaAnaliseIa.FotosNoAmbiente(0, 1), java.util.List.of(), java.util.List.of(),
                "JANELA_ESQUADRIA", java.util.List.of("PORTA"));
        server.expect(anything())
                .andExpect(jsonPath("$.contents[0].parts[0].text")
                        .value(allOf(
                                containsString("\"elementoAlvo\":\"JANELA_ESQUADRIA\""),
                                containsString("\"elementosDispensados\":[\"PORTA\"]"))))
                .andRespond(withSuccess(resposta("STOP", valido()), MediaType.APPLICATION_JSON));

        service.analisarImagem(3L, evidenciaComAlvo);

        server.verify();
    }

    @Test
    void observacaoUsaTemperaturaBaixaParaReanalisesReprodutiveis() throws Exception {
        server.expect(anything())
                .andExpect(jsonPath("$.generationConfig.temperature").value(lessThanOrEqualTo(0.2)))
                .andRespond(withSuccess(resposta("STOP", valido()), MediaType.APPLICATION_JSON));
        service.analisarImagem(3L, evidencia);
        server.verify();
    }

    @Test
    void temperaturaForaDoIntervaloSeguroEhRejeitada() {
        assertThatThrownBy(() -> new GeminiProperties("segredo", "gemini-3.8-flash", 5000, 30000, 2, 0, 0.9))
                .isInstanceOf(IllegalStateException.class).hasMessageContaining("temperatura");
        assertThatThrownBy(() -> new GeminiProperties("segredo", "gemini-3.8-flash", 5000, 30000, 2, 0, -0.1))
                .isInstanceOf(IllegalStateException.class);
        assertThat(new GeminiProperties("segredo", "gemini-3.8-flash", 5000, 30000, 2, 0).temperature()).isEqualTo(0.1);
    }

    @Test
    void jsonSemSchemaAninhadoDescreveContratoEProcessaAchadoSemCaixaNemCodigos() throws Exception {
        String visual = valido().replace("\"achados\":[]", """
                "achados":[{"criterio":"Acabamento","area":"porta","tipo":"LASCA",
                "descricao":"Lasca junto à maçaneta","evidencia":"Descontinuidade visível",
                "impacto":"Aspecto visual","gravidade":"BAIXA","confianca":"MEDIA",
                "recomendacao":"Conferir no local","localizacao":"Porta de entrada"}]
                """);
        server.expect(anything())
                .andExpect(jsonPath("$.generationConfig.responseSchema").doesNotExist())
                .andExpect(jsonPath("$.systemInstruction.parts[0].text")
                        .value(allOf(containsString("\"qualidade\""), containsString("\"achados\""),
                                containsString("\"descricao\""), containsString("\"box_2d\""))))
                .andRespond(withSuccess(resposta("STOP", visual), MediaType.APPLICATION_JSON));
        var resultado = mapper.readTree(service.analisarImagem(3L, evidencia));
        assertThat(resultado.path("achados").size()).isEqualTo(1);
        assertThat(resultado.path("achados").get(0).path("areaMarcada").isNull()).isTrue();
        server.verify();
    }

    @ParameterizedTest
    @ValueSource(strings = {"SAFETY", "MAX_TOKENS", "RECITATION"})
    void naoAprovaRespostaBloqueadaOuTruncada(String finish) throws Exception {
        server.expect(anything()).andRespond(withSuccess(resposta(finish, valido()), MediaType.APPLICATION_JSON));
        assertThatThrownBy(() -> service.analisarImagem(3L, evidencia))
                .isInstanceOf(GeminiIntegrationException.class)
                .hasMessageContaining("IA_INVALID_RESPONSE");
        server.verify();
    }

    @ParameterizedTest
    @ValueSource(strings = {"{}", "{\"candidates\":[]}", "não é JSON"})
    void ausenciaDeContratoNaoViraFotoSemAchados(String response) {
        server.expect(anything()).andRespond(withSuccess(response, MediaType.APPLICATION_JSON));
        assertThatThrownBy(() -> service.analisarImagem(3L, evidencia))
                .isInstanceOf(GeminiIntegrationException.class);
        server.verify();
    }

    @Test
    void erroDeAutenticacaoNaoRepeteNemExpoeCorpoSensivel() {
        server.expect(anything()).andRespond(withStatus(HttpStatus.FORBIDDEN).body("chave-ficticia"));
        assertThatThrownBy(() -> service.analisarImagem(3L, evidencia))
                .hasMessageContaining("IA_AUTHENTICATION")
                .hasMessageNotContaining("chave-ficticia").hasNoCause();
        server.verify();
    }

    @Test
    void limitaRetryDeQuotaEmDuasTentativas() {
        server.expect(anything()).andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));
        server.expect(anything()).andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));
        assertThatThrownBy(() -> service.analisarImagem(3L, evidencia)).hasMessageContaining("IA_RATE_LIMIT");
        server.verify();
    }

    @Test
    void achadoInvalidoNaoEhDescartadoSilenciosamente() throws Exception {
        String invalid = valido().replace("\"achados\":[]", "\"achados\":[{\"gravidade\":\"EXTREMA\"}]");
        server.expect(anything()).andRespond(withSuccess(resposta("STOP", invalid), MediaType.APPLICATION_JSON));
        assertThatThrownBy(() -> service.analisarImagem(3L, evidencia)).hasMessageContaining("IA_INVALID_RESPONSE");
    }

    @Test
    void achadoSemCampoEssencialNaoViraSucessoNoModoJson() throws Exception {
        String invalid = valido().replace("\"achados\":[]", """
                "achados":[{"criterio":"Acabamento","area":"porta","tipo":"LASCA",
                "evidencia":"Descontinuidade visível","impacto":"Aspecto visual",
                "gravidade":"BAIXA","confianca":"MEDIA","recomendacao":"Conferir no local",
                "localizacao":"Porta de entrada"}]
                """);
        server.expect(anything()).andRespond(withSuccess(resposta("STOP", invalid), MediaType.APPLICATION_JSON));
        assertThatThrownBy(() -> service.analisarImagem(3L, evidencia))
                .isInstanceOf(GeminiIntegrationException.class)
                .hasMessageContaining("IA_INVALID_RESPONSE");
        server.verify();
    }

    @Test
    void validaChaveEModeloSemExporSegredo() {
        assertThatThrownBy(() -> new GeminiProperties("", "gemini-3.8-flash", 5000, 30000, 2, 0))
                .hasMessageContaining("GEMINI_API_KEY");
        assertThatThrownBy(() -> new GeminiProperties("segredo", "../outro", 5000, 30000, 2, 0))
                .hasMessageNotContaining("segredo");
    }

    @Test
    void converteAchadoEBoxNativoSemGerarDecisoesDeRevisao() throws Exception {
        String json = valido().replace("\"achados\":[]", """
                "achados":[{"criterio":"Acabamento","area":"porta","tipo":"LASCA",
                "descricao":"Lasca junto à maçaneta","evidencia":"Descontinuidade visível",
                "impacto":"Aspecto visual","gravidade":"BAIXA","confianca":"MEDIA",
                "recomendacao":"Conferir no local","localizacao":"Porta de entrada",
                "categoriaCodigo":"PORTA","elementCode":"PORTA","defectCode":"LASCA_FURO_AMASSADO",
                "box_2d":[100,200,500,600]}]
                """);
        server.expect(anything()).andRespond(withSuccess(resposta("STOP", json), MediaType.APPLICATION_JSON));
        var result = mapper.readTree(service.analisarImagem(3L, evidencia));
        var finding = result.path("achados").get(0);
        assertThat(finding.path("descricao").asText()).isEqualTo("Lasca junto à maçaneta");
        assertThat(finding.path("confianca").asText()).isEqualTo("MEDIA");
        assertThat(finding.path("areaMarcada").path("x").asDouble()).isEqualTo(0.2);
        assertThat(finding.path("areaMarcada").path("largura").asDouble()).isEqualTo(0.4);
        assertThat(finding.path("areaMarcada").path("altura").asDouble()).isEqualTo(0.4);
        assertThat(finding.path("opcoesResposta").size()).isZero();
        server.verify();
    }

    @Test
    void erroDeTransporteNaoFazRetryCegoNemExpoeMensagemDaBiblioteca() {
        server.expect(anything()).andRespond(withException(new java.net.SocketTimeoutException("chave-ficticia")));
        assertThatThrownBy(() -> service.analisarImagem(3L, evidencia))
                .hasMessageContaining("IA_TRANSPORT_ERROR").hasMessageNotContaining("chave-ficticia").hasNoCause();
        server.verify();
    }

    @Test
    void repete503UmaVezEReutilizaRespostaValida() throws Exception {
        server.expect(anything()).andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));
        server.expect(anything()).andRespond(withSuccess(resposta("STOP", valido()), MediaType.APPLICATION_JSON));
        assertThat(mapper.readTree(service.analisarImagem(3L, evidencia)).path("qualidade").asText()).isEqualTo("SUFICIENTE");
        server.verify();
    }

    private String valido() {
        return """
                {"qualidade":"SUFICIENTE","resumo":"Sem sinais visuais nesta foto.",
                "limitacoes":[],"orientacaoNovaCaptura":null,"elementosVisiveis":["PAREDE"],"achados":[]}
                """;
    }

    private String resposta(String finish, String json) throws Exception {
        return mapper.writeValueAsString(Map.of("candidates", java.util.List.of(Map.of(
                "finishReason", finish, "content", Map.of("parts", java.util.List.of(Map.of("text", json)))))));
    }
}
