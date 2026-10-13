package br.com.vistoriapredial.integration.oci.genai;

import br.com.vistoriapredial.integration.oci.genai.config.OciGenAiProperties;
import br.com.vistoriapredial.storage.StorageException;
import br.com.vistoriapredial.storage.StorageService;
import br.com.vistoriapredial.storage.StoredFile;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory;
import br.com.vistoriapredial.vistoria.application.analysis.ResultadoAnaliseCalculator;
import br.com.vistoriapredial.vistoria.application.ia.EvidenciaAnaliseIa;
import br.com.vistoriapredial.vistoria.application.ia.SolicitacaoAnaliseIa;
import br.com.vistoriapredial.vistoria.domain.CategoriaEvidencia;
import br.com.vistoriapredial.vistoria.domain.TipoAmbiente;
import br.com.vistoriapredial.vistoria.domain.TipoImovel;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.oracle.bmc.generativeaiinference.model.ChatContent;
import com.oracle.bmc.generativeaiinference.model.ChatDetails;
import com.oracle.bmc.generativeaiinference.model.ChatChoice;
import com.oracle.bmc.generativeaiinference.model.ChatResult;
import com.oracle.bmc.generativeaiinference.model.GenericChatRequest;
import com.oracle.bmc.generativeaiinference.model.GenericChatResponse;
import com.oracle.bmc.generativeaiinference.model.ImageContent;
import com.oracle.bmc.generativeaiinference.model.OnDemandServingMode;
import com.oracle.bmc.generativeaiinference.model.AssistantMessage;
import com.oracle.bmc.generativeaiinference.model.TextContent;
import com.oracle.bmc.generativeaiinference.model.UserMessage;
import com.oracle.bmc.generativeaiinference.requests.ChatRequest;
import com.oracle.bmc.generativeaiinference.responses.ChatResponse;
import com.oracle.bmc.model.BmcException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import org.slf4j.LoggerFactory;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class OciGenAiIntegrationServiceTest {

    private static final String RESPOSTA_VALIDA = """
            {
              "imageQuality":"SUFICIENTE",
              "summary":"A evidência permite avaliar visualmente o ambiente.",
              "limitations":[],
              "captureGuidance":null,
              "findings":[]
            }
            """;
    private static final Instant AGORA = Instant.parse("2026-09-30T18:00:00Z");

    private StorageService storageService;
    private FakeChatClient chatClient;
    private ObjectMapper objectMapper;
    private OciGenAiIntegrationService service;

    @BeforeEach
    void setUp() {
        storageService = mock(StorageService.class);
        chatClient = new FakeChatClient();
        objectMapper = new ObjectMapper();
        OciGenAiProperties properties = new OciGenAiProperties();
        properties.setCompartmentId("ocid1.compartment.oc1..vistoria");
        service = new OciGenAiIntegrationService(
                storageService,
                chatClient,
                properties,
                new AnaliseVistoriaDocumentFactory(objectMapper, new ResultadoAnaliseCalculator()),
                objectMapper,
                Clock.fixed(AGORA, ZoneOffset.UTC),
                () -> "analise-oci-123");
    }

    @Test
    void deveFazerUmaChamadaPorImagemEManterAssociacaoComAmbiente() throws Exception {
        chatClient.responder(RESPOSTA_VALIDA);
        chatClient.responder(RESPOSTA_VALIDA);
        armazenar("uploads/sala.jpg", MediaType.IMAGE_JPEG, new byte[]{1, 2});
        armazenar("uploads/cozinha.png", MediaType.IMAGE_PNG, new byte[]{3, 4});
        SolicitacaoAnaliseIa solicitacao = new SolicitacaoAnaliseIa(77L, List.of(
                evidencia(1L, 10L, "Sala", CategoriaEvidencia.VISAO_GERAL,
                        "uploads/sala.jpg", "image/jpeg"),
                evidencia(2L, 20L, "Cozinha", CategoriaEvidencia.DETALHE,
                        "uploads/cozinha.png", "image/png")));

        JsonNode documento = objectMapper.readTree(service.analisar(solicitacao));

        assertThat(chatClient.requisicoes).hasSize(2);
        assertThat(documento.path("version").asInt()).isEqualTo(2);
        assertThat(documento.path("images").get(0).path("environment").path("name").asText())
                .isEqualTo("Sala");
        assertThat(documento.path("images").get(1).path("environment").path("name").asText())
                .isEqualTo("Cozinha");
        assertThat(documento.path("execution").path("analysisId").asText())
                .isEqualTo("analise-oci-123");
    }

    @Test
    void deveRegistrarInicioEConclusaoComMetadadosSegurosECategoria() {
        prepararSucesso(MediaType.IMAGE_JPEG, new byte[]{1, 2, 3});
        Logger logger = (Logger) LoggerFactory.getLogger(OciGenAiIntegrationService.class);
        ListAppender<ILoggingEvent> appender = new ListAppender<>();
        appender.start();
        logger.addAppender(appender);
        try {
            service.analisar(solicitacaoPadrao());

            String logs = appender.list.stream()
                    .map(ILoggingEvent::getFormattedMessage)
                    .reduce("", (left, right) -> left + "\n" + right);
            assertThat(logs)
                    .contains("Análise OCI iniciada")
                    .contains("provedor=oci")
                    .contains("modelo=google.gemini-2.5-flash")
                    .contains("categoria=APROVADO")
                    .contains("duracaoMs=")
                    .doesNotContain("AQID")
                    .doesNotContain(RESPOSTA_VALIDA);
        } finally {
            logger.detachAppender(appender);
            appender.stop();
        }
    }

    @Test
    void deveEnviarInstrucaoEmPortuguesComAmbienteECategoria() {
        prepararSucesso(MediaType.IMAGE_JPEG, new byte[]{1, 2, 3});

        service.analisar(solicitacaoPadrao());

        String instrucao = textoDa(chatClient.ultimaRequisicao());
        assertThat(instrucao)
                .contains("Analise a evidência fotográfica")
                .contains("Ambiente: Sala integrada")
                .contains("Categoria: VISAO_GERAL")
                .contains("Responda APENAS com um objeto JSON");
    }

    @Test
    void deveEnviarImagemComoDataUriSemAlterarOsBytes() {
        prepararSucesso(MediaType.IMAGE_JPEG, new byte[]{1, 2, 3});

        service.analisar(solicitacaoPadrao());

        assertThat(imagemDa(chatClient.ultimaRequisicao()).getImageUrl().getUrl())
                .isEqualTo("data:image/jpeg;base64,AQID");
    }

    @Test
    void deveUsarGeminiNoModoSobDemandaECompartmentConfigurado() {
        prepararSucesso(MediaType.IMAGE_JPEG, new byte[]{1});

        service.analisar(solicitacaoPadrao());

        ChatDetails details = chatClient.ultimaRequisicao().getChatDetails();
        assertThat(details.getCompartmentId()).isEqualTo("ocid1.compartment.oc1..vistoria");
        assertThat(details.getServingMode()).isInstanceOf(OnDemandServingMode.class);
        assertThat(((OnDemandServingMode) details.getServingMode()).getModelId())
                .isEqualTo("google.gemini-2.5-flash");
    }

    @Test
    void deveLimitarTokensDeSaidaParaEvitarRespostaTruncada() {
        // Regressão: sem maxTokens, o default do modelo truncava a resposta
        // no meio de uma string sempre que a foto real gerava vários achados
        // detalhados — nunca reproduzido com uma foto sintética simples
        // (resposta curta demais pra bater no limite), só descoberto com uma
        // foto real de obra inacabada na VM (JsonEOFException esperando
        // fechar aspa que nunca chegou).
        prepararSucesso(MediaType.IMAGE_JPEG, new byte[]{1});

        service.analisar(solicitacaoPadrao());

        GenericChatRequest request = genericRequest(chatClient.ultimaRequisicao());
        assertThat(request.getMaxTokens()).isNotNull().isGreaterThanOrEqualTo(4096);
    }

    @Test
    void naoDeveUsarResponseFormatEstruturado() {
        // Regressão: JsonSchemaResponseFormat parecia a forma correta de garantir
        // JSON aderente ao contrato, e passava em todo teste que mocka o client —
        // mas contra a API real da OCI, o Gemini (google.gemini-2.5-flash,
        // sa-saopaulo-1) rejeita QUALQUER schema estruturado com 400
        // "Request contains an invalid argument", mesmo um schema minimalista e
        // sem nenhum campo fora do padrão. Confirmado isolando a variável: a
        // mesma chamada, trocando só responseFormat por null, funciona e devolve
        // uma análise real. A solução agora é descrever o JSON esperado no texto
        // do prompt (ver REQUIRED_PROMPT_FIELD_NAMES) e tolerar o model
        // envolvendo a resposta em bloco de código markdown, que ele faz mesmo
        // quando instruído a não fazer (ver removerBlocoMarkdownNaResposta).
        prepararSucesso(MediaType.IMAGE_JPEG, new byte[]{1});

        service.analisar(solicitacaoPadrao());

        GenericChatRequest request = genericRequest(chatClient.ultimaRequisicao());
        assertThat(request.getResponseFormat()).isNull();
    }

    @Test
    void devePedirOFormatoJsonExatoNoTextoDoPrompt() {
        // Sem responseFormat estruturado, o único jeito do Gemini saber o
        // formato esperado é o texto do prompt — precisa nomear exatamente os
        // campos que ModelResponse/ModelFinding exigem (ver RESPONSE_FIELDS),
        // senão ele usa nomes livres (confirmado contra a API real: sem essa
        // instrução, o modelo respondeu com "qualidade_imagem" em vez de
        // "imageQuality").
        prepararSucesso(MediaType.IMAGE_JPEG, new byte[]{1});

        service.analisar(solicitacaoPadrao());

        String prompt = textoDa(chatClient.ultimaRequisicao());
        List<String> camposObrigatorios = List.of(
                "imageQuality", "summary", "limitations", "captureGuidance", "findings",
                "criterion", "area", "category", "description", "evidence", "impact",
                "severity", "confidence", "recommendation", "location", "guidance");
        for (String campo : camposObrigatorios) {
            assertThat(prompt).as("prompt deve citar o campo '%s'", campo).contains(campo);
        }
        // O prompt proíbe inventar conformidade normativa; o campo não pode pedir norma.
        assertThat(prompt).doesNotContain("critério normativo").contains("sinal visual");
        // Cenário de entrega de chaves: defeitos de acabamento e o falso positivo mais comum.
        assertThat(prompt).contains("entrega de chaves", "rejunte", "respingo", "sujeira de obra", "sombra", "reflexo");
    }

    @Test
    void deveRemoverBlocoDeCodigoMarkdownAntesDeInterpretarAResposta() throws Exception {
        // O Gemini costuma envolver o JSON em ```json ... ``` mesmo quando o
        // prompt pede explicitamente pra não fazer isso — confirmado contra a
        // API real. O parser precisa tolerar isso.
        chatClient.responder("```json\n" + RESPOSTA_VALIDA + "\n```");
        armazenar("uploads/sala.jpg", MediaType.IMAGE_JPEG, new byte[]{1});

        String documento = service.analisar(new SolicitacaoAnaliseIa(1L, List.of(
                evidencia(1L, 10L, "Sala", CategoriaEvidencia.VISAO_GERAL,
                        "uploads/sala.jpg", "image/jpeg"))));

        assertThat(objectMapper.readTree(documento)).isNotNull();
    }

    @Test
    void deveAceitarGravidadeEConfiancaComAcentoEmPortugues() throws Exception {
        // Confirmado em produção: o Gemini às vezes escreve "MÉDIA"/"CRÍTICA"
        // com acento mesmo o prompt pedindo os tokens exatos sem acento — isso
        // derrubava a análise da imagem inteira com IA_INVALID_RESPONSE.
        String respostaComAcento = """
                {
                  "imageQuality":"SUFICIENTE",
                  "summary":"A evidência permite avaliar visualmente o ambiente.",
                  "limitations":[],
                  "captureGuidance":null,
                  "findings":[{
                    "criterion":"c","area":"parede","category":"mancha",
                    "description":"d","evidence":"e","impact":"i",
                    "severity":"MÉDIA","confidence":"ALTA",
                    "recommendation":"r","location":"l","guidance":"g",
                    "boundingBox":null
                  }]
                }
                """;
        chatClient.responder(respostaComAcento);
        armazenar("uploads/sala.jpg", MediaType.IMAGE_JPEG, new byte[]{1});

        String documento = service.analisar(new SolicitacaoAnaliseIa(1L, List.of(
                evidencia(1L, 10L, "Sala", CategoriaEvidencia.VISAO_GERAL,
                        "uploads/sala.jpg", "image/jpeg"))));

        JsonNode finding = objectMapper.readTree(documento).path("images").get(0).path("findings").get(0);
        assertThat(finding.path("severity").textValue()).isEqualTo("MEDIA");
        assertThat(finding.path("confidence").textValue()).isEqualTo("ALTA");
    }

    @Test
    void deveRejeitarRespostaComAchadoDeGravidadeDesconhecida() throws Exception {
        String respostaInvalida = """
                {
                  "imageQuality":"SUFICIENTE",
                  "summary":"A evidência permite avaliar visualmente o ambiente.",
                  "limitations":[],
                  "captureGuidance":null,
                  "findings":[{
                    "criterion":"c","area":"parede","category":"mancha",
                    "description":"d","evidence":"e","impact":"i",
                    "severity":"NAO_EXISTE","confidence":"ALTA",
                    "recommendation":"r","location":"l","guidance":"g",
                    "boundingBox":null
                  }]
                }
                """;
        prepararResposta(respostaInvalida);

        assertThatThrownBy(() -> service.analisar(solicitacaoPadrao()))
                .isInstanceOf(OciGenAiIntegrationException.class)
                .extracting("categoria").isEqualTo(OciGenAiFailureCategory.IA_INVALID_RESPONSE);
    }

    @Test
    void deveAceitarSinonimosDeGravidadeECampoExtraOuOpcionalAusente() throws Exception {
        prepararResposta("""
                {
                  "imageQuality":"SUFICIENTE",
                  "campoNovoDoModelo":"ignorado",
                  "findings":[
                    {"criterion":"c","area":"parede","category":"mancha","description":"d","evidence":"e",
                     "impact":"i","severity":"MODERADA","confidence":"ALTA","recommendation":"r",
                     "location":"l","guidance":"g","boundingBox":null},
                    {"criterion":"c","area":"piso","category":"risco","description":"d2","evidence":"e",
                     "impact":"i","severity":"BAIXA","confidence":"ALTA","recommendation":"r",
                     "location":"l","guidance":"g","boundingBox":null}
                  ]
                }
                """);

        JsonNode imagem = objectMapper.readTree(service.analisar(solicitacaoPadrao())).path("images").get(0);

        assertThat(imagem.path("findings")).hasSize(2);
        assertThat(imagem.path("findings").get(0).path("severity").textValue()).isEqualTo("MEDIA");
        assertThat(imagem.path("findings").get(0).path("description").textValue()).isEqualTo("d");
    }

    @Test
    void deveRefazerAChamadaUmaVezQuandoOJsonVemQuebrado() throws Exception {
        chatClient.responder("{ isto não é json");
        prepararSucesso(MediaType.IMAGE_JPEG, new byte[]{1});

        JsonNode imagem = objectMapper.readTree(service.analisar(solicitacaoPadrao())).path("images").get(0);

        assertThat(imagem.path("imageQuality").textValue()).isEqualTo("SUFICIENTE");
        assertThat(chatClient.requisicoes).hasSize(2);
    }

    @ParameterizedTest
    @CsvSource({
            "image/jpeg,jpg",
            "image/png,png",
            "image/webp,webp"
    })
    void deveAceitarFormatosSuportados(String contentType, String extension) {
        MediaType mediaType = MediaType.parseMediaType(contentType);
        String path = "uploads/evidencia." + extension;
        chatClient.responder(RESPOSTA_VALIDA);
        armazenar(path, mediaType, new byte[]{9});
        SolicitacaoAnaliseIa solicitacao = new SolicitacaoAnaliseIa(77L, List.of(
                evidencia(1L, 10L, "Sala", CategoriaEvidencia.VISAO_GERAL,
                        path, contentType)));

        service.analisar(solicitacao);

        assertThat(imagemDa(chatClient.ultimaRequisicao()).getImageUrl().getUrl())
                .startsWith("data:" + contentType + ";base64,");
    }

    @Test
    void deveRejeitarTipoNaoSuportadoAntesDaRede() {
        armazenar("uploads/evidencia.gif", MediaType.IMAGE_GIF, new byte[]{1});
        SolicitacaoAnaliseIa solicitacao = new SolicitacaoAnaliseIa(77L, List.of(
                evidencia(1L, 10L, "Sala", CategoriaEvidencia.VISAO_GERAL,
                        "uploads/evidencia.gif", "image/gif")));

        assertThatThrownBy(() -> service.analisar(solicitacao))
                .isInstanceOf(OciGenAiIntegrationException.class)
                .extracting("categoria")
                .isEqualTo(OciGenAiFailureCategory.IA_INVALID_IMAGE);
        assertThat(chatClient.requisicoes).isEmpty();
    }

    @Test
    void deveRejeitarImagemMaiorQueSeteMegabytesAntesDaRede() {
        byte[] bytes = new byte[7 * 1024 * 1024 + 1];
        armazenar("uploads/sala.jpg", MediaType.IMAGE_JPEG, bytes);

        assertThatThrownBy(() -> service.analisar(solicitacaoPadrao()))
                .isInstanceOf(OciGenAiIntegrationException.class)
                .extracting("categoria")
                .isEqualTo(OciGenAiFailureCategory.IA_INVALID_IMAGE);
        assertThat(chatClient.requisicoes).isEmpty();
    }

    @Test
    void deveRejeitarImagemVaziaAntesDaRede() {
        armazenar("uploads/sala.jpg", MediaType.IMAGE_JPEG, new byte[0]);

        assertThatThrownBy(() -> service.analisar(solicitacaoPadrao()))
                .isInstanceOf(OciGenAiIntegrationException.class)
                .extracting("categoria")
                .isEqualTo(OciGenAiFailureCategory.IA_INVALID_IMAGE);
        assertThat(chatClient.requisicoes).isEmpty();
    }

    @ParameterizedTest
    @CsvSource({
            "401,OCI_AUTHENTICATION_FAILED",
            "403,OCI_AUTHORIZATION_FAILED",
            "404,OCI_MODEL_NOT_AVAILABLE",
            "429,OCI_QUOTA_EXCEEDED",
            "503,OCI_TEMPORARILY_UNAVAILABLE"
    })
    void deveClassificarFalhasHttp(int status, OciGenAiFailureCategory categoria) {
        armazenar("uploads/sala.jpg", MediaType.IMAGE_JPEG, new byte[]{1});
        chatClient.falhar(excecaoOci(status, false));

        assertThatThrownBy(() -> service.analisar(solicitacaoPadrao()))
                .isInstanceOf(OciGenAiIntegrationException.class)
                .extracting("categoria")
                .isEqualTo(categoria);
    }

    @Test
    void deveClassificarTimeoutComoIndisponibilidadeTemporaria() {
        armazenar("uploads/sala.jpg", MediaType.IMAGE_JPEG, new byte[]{1});
        chatClient.falhar(excecaoOci(0, true));

        assertThatThrownBy(() -> service.analisar(solicitacaoPadrao()))
                .isInstanceOf(OciGenAiIntegrationException.class)
                .extracting("categoria")
                .isEqualTo(OciGenAiFailureCategory.OCI_TEMPORARILY_UNAVAILABLE);
    }

    @Test
    void deveClassificarRespostaSemCorpo() {
        armazenar("uploads/sala.jpg", MediaType.IMAGE_JPEG, new byte[]{1});
        chatClient.respostas.add(ChatResponse.builder().__httpStatusCode__(200).build());

        assertThatThrownBy(() -> service.analisar(solicitacaoPadrao()))
                .isInstanceOf(OciGenAiIntegrationException.class)
                .extracting("categoria")
                .isEqualTo(OciGenAiFailureCategory.IA_INVALID_RESPONSE);
    }

    @Test
    void deveClassificarJsonInvalido() {
        chatClient.responder("não é json");
        prepararResposta("também não é json");

        assertThatThrownBy(() -> service.analisar(solicitacaoPadrao()))
                .isInstanceOf(OciGenAiIntegrationException.class)
                .extracting("categoria")
                .isEqualTo(OciGenAiFailureCategory.IA_INVALID_RESPONSE);
        assertThat(chatClient.requisicoes).hasSize(2);
    }

    @Test
    void deveClassificarSchemaInvalido() {
        prepararResposta("{\"imageQuality\":\"DESCONHECIDA\"}");

        assertThatThrownBy(() -> service.analisar(solicitacaoPadrao()))
                .isInstanceOf(OciGenAiIntegrationException.class)
                .extracting("categoria")
                .isEqualTo(OciGenAiFailureCategory.IA_INVALID_RESPONSE);
    }

    @Test
    void deveClassificarFalhaDoStorageSemChamarRede() {
        when(storageService.load("uploads/sala.jpg"))
                .thenThrow(new StorageException("detalhe local sensível"));

        assertThatThrownBy(() -> service.analisar(solicitacaoPadrao()))
                .isInstanceOf(OciGenAiIntegrationException.class)
                .hasMessageNotContaining("sensível")
                .extracting("categoria")
                .isEqualTo(OciGenAiFailureCategory.IA_STORAGE_FAILURE);
        assertThat(chatClient.requisicoes).isEmpty();
    }

    @Test
    void deveAnalisarUmaUnicaImagemRetornandoObservacaoSerializada() throws Exception {
        prepararSucesso(MediaType.IMAGE_JPEG, new byte[]{1, 2, 3});

        String json = service.analisarImagem(77L, evidencia(
                1L, 10L, "Sala integrada", CategoriaEvidencia.VISAO_GERAL,
                "uploads/sala.jpg", "image/jpeg"));

        JsonNode observacao = objectMapper.readTree(json);
        assertThat(observacao.path("storagePath").textValue()).isEqualTo("uploads/sala.jpg");
        assertThat(observacao.path("qualidade").textValue()).isEqualTo("SUFICIENTE");
        assertThat(chatClient.requisicoes).hasSize(1);
    }

    @Test
    void deveEnviarOTipoDoAmbienteEGuardarARespostaConversacional() throws Exception {
        prepararResposta("""
                {"imageQuality":"SUFICIENTE","summary":"Box e piso visíveis.","limitations":[],
                 "captureGuidance":null,"findings":[],
                 "reply":"O box e o piso aparecem bem. Agora fotografe o ralo de perto."}
                """);

        String json = service.analisarImagem(77L, new EvidenciaAnaliseIa(1L, 10L, "Banheiro social",
                CategoriaEvidencia.VISAO_GERAL, "uploads/sala.jpg", "image/jpeg", TipoAmbiente.BANHEIRO));

        String prompt = textoDa(chatClient.ultimaRequisicao());
        assertThat(prompt).contains("Tipo do ambiente: BANHEIRO").contains("\"reply\"");
        assertThat(objectMapper.readTree(json).path("respostaConversa").textValue())
                .isEqualTo("O box e o piso aparecem bem. Agora fotografe o ralo de perto.");
    }

    @Test
    void deveDelimitarContextoDoAmbienteEDevolverElementosVisiveisEOpcoes() throws Exception {
        armazenar("uploads/suite.jpg", MediaType.IMAGE_JPEG, new byte[]{1, 2});
        prepararResposta("""
                {
                  "imageQuality": "SUFICIENTE",
                  "summary": "Banheiro da suíte com revestimento e box visíveis.",
                  "limitations": [],
                  "captureGuidance": null,
                  "reply": "O box e a parede aparecem bem. Agora fotografe o ralo e a bancada.",
                  "visibleElements": ["BOX_VEDACAO", "TETO_FORRO"],
                  "findings": [
                    {
                      "criterion": "Indício visual de umidade",
                      "area": "parede",
                      "category": "mancha de umidade",
                      "categoryCode": "UMIDADE_INFILTRACAO",
                      "description": "Mancha escura próxima ao teto",
                      "evidence": "Tonalidade alterada no reboco",
                      "impact": "Possível infiltração na alvenaria",
                      "severity": "ALTA",
                      "confidence": "MEDIA",
                      "recommendation": "Verificar se está úmida ao toque",
                      "location": "Perto do forro",
                      "guidance": "Toque na mancha para sentir a umidade",
                      "verificationQuestion": "A mancha está úmida ao toque?",
                      "answerOptions": [
                        {"label": "Está úmida", "decision": "CONCORDO", "context": "Está úmida ao toque."},
                        {"label": "Só escurecida", "decision": "CONTEXTO_ADICIONAL", "context": "Está seca, só escura."},
                        {"label": "Não é mancha", "decision": "CONTESTO", "context": "É sombra da lâmpada."}
                      ]
                    }
                  ]
                }
                """);

        EvidenciaAnaliseIa evidencia = new EvidenciaAnaliseIa(
                10L,
                20L,
                "Banheiro da suíte",
                CategoriaEvidencia.VISAO_GERAL,
                "uploads/suite.jpg",
                "image/jpeg",
                TipoAmbiente.BANHEIRO,
                br.com.vistoriapredial.vistoria.domain.TipoImovel.APARTAMENTO,
                List.of("BOX_VEDACAO", "RALO_CAIMENTO", "TETO_FORRO"),
                List.of("BOX_VEDACAO"),
                List.of("Possível falha de rejunte anterior (confiança MEDIA)"));

        String json = service.analisarImagem(99L, evidencia);

        String prompt = textoDa(chatClient.ultimaRequisicao());
        assertThat(prompt)
                .contains("<contexto>")
                .contains("</contexto>")
                .contains("\"cenario\": \"entrega de chaves de imóvel novo\"")
                .contains("\"tipo\": \"APARTAMENTO\"")
                .contains("\"tipo\": \"BANHEIRO\"")
                .contains("\"nome\": \"Banheiro da suíte\"")
                .contains("\"elementosSugeridos\": [\"BOX_VEDACAO\", \"RALO_CAIMENTO\", \"TETO_FORRO\"]")
                .contains("\"jaFotografados\": [\"BOX_VEDACAO\"]")
                .contains("Regra fundamental de proteção")
                .contains("\"visibleElements\"")
                .contains("\"verificationQuestion\"")
                .contains("\"answerOptions\"");

        JsonNode observacao = objectMapper.readTree(json);
        assertThat(observacao.path("elementosVisiveis"))
                .extracting(JsonNode::textValue)
                .containsExactly("BOX_VEDACAO", "TETO_FORRO");

        JsonNode achado = observacao.path("achados").get(0);
        assertThat(achado.path("perguntaVerificacao").textValue()).isEqualTo("A mancha está úmida ao toque?");
        assertThat(achado.path("opcoesResposta")).hasSize(3);
        assertThat(achado.path("opcoesResposta").get(0).path("rotulo").textValue()).isEqualTo("Está úmida");
        assertThat(achado.path("opcoesResposta").get(0).path("decisao").textValue()).isEqualTo("CONCORDO");
    }

    @Test
    void deveClassificarFalhaNaAnaliseDeUmaUnicaImagem() {
        armazenar("uploads/sala.jpg", MediaType.IMAGE_JPEG, new byte[]{1});
        chatClient.falhar(excecaoOci(503, false));

        assertThatThrownBy(() -> service.analisarImagem(77L, solicitacaoPadrao().evidencias().get(0)))
                .isInstanceOf(OciGenAiIntegrationException.class)
                .extracting("categoria")
                .isEqualTo(OciGenAiFailureCategory.OCI_TEMPORARILY_UNAVAILABLE);
    }

    @Test
    void deveExporVersaoDoPromptUsadaNaAnalise() {
        assertThat(service.versaoPrompt()).isEqualTo("oci-gemini-evidencia-v7");
    }

    @Test
    void deveIncluirDiretrizesDoPromptV6NaRequisicao() throws Exception {
        chatClient.responder(RESPOSTA_VALIDA);
        armazenar("uploads/sala-visao-geral.jpg", MediaType.IMAGE_JPEG, new byte[]{1, 2, 3});
        SolicitacaoAnaliseIa solicitacao = new SolicitacaoAnaliseIa(1L, List.of(
                evidencia(1L, 10L, "Sala", CategoriaEvidencia.VISAO_GERAL, "uploads/sala-visao-geral.jpg", "image/jpeg")));

        service.analisar(solicitacao);

        String prompt = textoDa(chatClient.ultimaRequisicao());

        assertThat(prompt).contains("ANTI-FALSOS POSITIVOS");
        assertThat(prompt).contains("CATEGORIA DA FOTO: VISAO_GERAL");
        assertThat(prompt).contains("visualAssessment");
        assertThat(prompt).contains("box_2d");
    }

    @Test
    void deveRedimensionarImagemMaiorQue1920pxMantendoProporcao() throws Exception {
        BufferedImage grande = new BufferedImage(3000, 2000, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        ImageIO.write(grande, "jpg", baos);

        var original = new OciGenAiIntegrationService.ImagemCarregada("image/jpeg", baos.toByteArray());
        var otimizada = service.otimizarParaIa(original);

        assertThat(otimizada.mediaType()).isEqualTo("image/jpeg");
        BufferedImage resultado = ImageIO.read(new ByteArrayInputStream(otimizada.bytes()));
        assertThat(resultado.getWidth()).isEqualTo(1920);
        assertThat(resultado.getHeight()).isEqualTo(1280);
    }

    @Test
    void devePreservarImagemMenorQue1920pxSemRedimensionar() throws Exception {
        BufferedImage normal = new BufferedImage(800, 600, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        ImageIO.write(normal, "jpg", baos);

        var original = new OciGenAiIntegrationService.ImagemCarregada("image/jpeg", baos.toByteArray());
        var otimizada = service.otimizarParaIa(original);

        BufferedImage resultado = ImageIO.read(new ByteArrayInputStream(otimizada.bytes()));
        assertThat(resultado.getWidth()).isEqualTo(800);
        assertThat(resultado.getHeight()).isEqualTo(600);
    }

    @Test
    void deveManterBytesOriginaisSeImagemNaoForDecodificavel() {
        var invalida = new OciGenAiIntegrationService.ImagemCarregada("image/jpeg", new byte[]{1, 2, 3});
        var resultado = service.otimizarParaIa(invalida);

        assertThat(resultado.bytes()).isSameAs(invalida.bytes());
    }

    @Test
    void deveMapearCategoryCodeEForcarGravidadeBaixaParaLimpezaDeObra() throws Exception {
        prepararResposta("""
                {
                  "imageQuality": "SUFICIENTE",
                  "summary": "Sujeira de obra no piso.",
                  "findings": [
                    {
                      "criterion": "visual",
                      "area": "piso",
                      "category": "resto de gesso",
                      "categoryCode": "LIMPEZA_OBRA",
                      "description": "gesso no piso",
                      "evidence": "poeira branca",
                      "impact": "estético",
                      "severity": "ALTA",
                      "confidence": "MEDIA",
                      "recommendation": "limpar com espátula",
                      "location": "canto da sala",
                      "guidance": "veja se sai facilmente"
                    }
                  ]
                }
                """);

        JsonNode imagem = objectMapper.readTree(service.analisar(solicitacaoPadrao())).path("images").get(0);

        assertThat(imagem.path("findings")).hasSize(1);
        JsonNode achado = imagem.path("findings").get(0);
        assertThat(achado.path("categoryCode").textValue()).isEqualTo("LIMPEZA_OBRA");
        assertThat(achado.path("severity").textValue()).isEqualTo("BAIXA");
    }

    @Test
    void deveInferirCategoryCodeQuandoAusenteMasComCategoryMapeavel() throws Exception {
        prepararResposta("""
                {
                  "imageQuality": "SUFICIENTE",
                  "summary": "Trinca na parede.",
                  "findings": [
                    {
                      "criterion": "visual",
                      "area": "parede",
                      "category": "fissura no reboco",
                      "description": "linha contínua",
                      "evidence": "traço fino",
                      "impact": "estético",
                      "severity": "MEDIA",
                      "confidence": "ALTA",
                      "recommendation": "monitorar",
                      "location": "meio da parede",
                      "guidance": "toque para ver se há desnível"
                    }
                  ]
                }
                """);

        JsonNode imagem = objectMapper.readTree(service.analisar(solicitacaoPadrao())).path("images").get(0);

        assertThat(imagem.path("findings")).hasSize(1);
        JsonNode achado = imagem.path("findings").get(0);
        assertThat(achado.path("categoryCode").textValue()).isEqualTo("FISSURA");
        assertThat(achado.path("severity").textValue()).isEqualTo("MEDIA");
    }

    @Test
    void deveClassificarFalhaAoLerResourceSemChamarRede() throws Exception {
        ByteArrayResource resource = mock(ByteArrayResource.class);
        when(resource.getContentAsByteArray()).thenThrow(new IOException("conteúdo privado"));
        when(storageService.load("uploads/sala.jpg"))
                .thenReturn(new StoredFile(resource, MediaType.IMAGE_JPEG, 3));

        assertThatThrownBy(() -> service.analisar(solicitacaoPadrao()))
                .isInstanceOf(OciGenAiIntegrationException.class)
                .hasMessageNotContaining("privado")
                .extracting("categoria")
                .isEqualTo(OciGenAiFailureCategory.IA_STORAGE_FAILURE);
        assertThat(chatClient.requisicoes).isEmpty();
    }

    private void prepararSucesso(MediaType mediaType, byte[] bytes) {
        chatClient.responder(RESPOSTA_VALIDA);
        armazenar("uploads/sala.jpg", mediaType, bytes);
    }

    @Test
    void deveConterRegrasChaveNoTextoDoPrompt() {
        armazenar("uploads/sala.jpg", MediaType.IMAGE_JPEG, new byte[]{1, 2});
        chatClient.responder(RESPOSTA_VALIDA);

        service.analisarImagem(77L, solicitacaoPadrao().evidencias().get(0));

        String prompt = textoDa(chatClient.ultimaRequisicao());
        assertThat(prompt)
                .doesNotContain("classifique a superfície como ÍNTEGRA")
                .contains("incerteza não prova integridade")
                .contains("Nunca peça foto de perto")
                .contains("LIMPEZA_OBRA")
                .contains("elementCode")
                .contains("defectCode")
                .contains("Não comece com \"A foto mostra\", \"Sua foto mostra\" nem \"Nesta foto\".")
                .contains("Solicitar à construtora");
    }

    @Test
    void deveSerializarContextoComFormatacaoJsonValidaMesmoComCaracteresEspeciais() throws Exception {
        armazenar("uploads/sala.jpg", MediaType.IMAGE_JPEG, new byte[]{1, 2});
        chatClient.responder(RESPOSTA_VALIDA);

        EvidenciaAnaliseIa evidenciaComEspeciais = new EvidenciaAnaliseIa(
                1L, 10L, "Sala \"Especial\"", CategoriaEvidencia.VISAO_GERAL,
                "uploads/sala.jpg", "image/jpeg", TipoAmbiente.SALA, TipoImovel.APARTAMENTO,
                List.of("PAREDES", "PORTA"),
                List.of("PORTA"),
                List.of("Porta · lasca · gravidade ALTA · Descrição com \"aspas\", quebra\nde linha e barra \\ invertida"),
                new EvidenciaAnaliseIa.FotosNoAmbiente(1, 2),
                List.of("PAREDES"),
                List.of("PORTA"),
                "JANELA_ESQUADRIA",
                List.of("PORTA"));

        service.analisarImagem(77L, evidenciaComEspeciais);

        String prompt = textoDa(chatClient.ultimaRequisicao());
        int inicio = prompt.indexOf("<contexto>") + "<contexto>".length();
        int fim = prompt.indexOf("</contexto>");
        String jsonContexto = prompt.substring(inicio, fim).trim();

        JsonNode contextoNode = objectMapper.readTree(jsonContexto);
        assertThat(contextoNode.isObject()).isTrue();
        assertThat(contextoNode.path("fotosNoAmbiente").path("visaoGeral").intValue()).isEqualTo(1);
        assertThat(contextoNode.path("fotosNoAmbiente").path("detalhe").intValue()).isEqualTo(2);
        assertThat(contextoNode.path("elementosComFotoAmpla").get(0).textValue()).isEqualTo("PAREDES");
        assertThat(contextoNode.path("faltaFotografar").get(0).textValue()).isEqualTo("PORTA");
        assertThat(contextoNode.path("elementoAlvo").textValue()).isEqualTo("JANELA_ESQUADRIA");
        assertThat(contextoNode.path("elementosDispensados").get(0).textValue()).isEqualTo("PORTA");
        assertThat(contextoNode.path("observacoesAnteriores").get(0).textValue())
                .contains("aspas", "\n", "\\");
    }

    @Test
    void deveLerTolerantementeElementCodeEDefectCodeDesconhecidosSemDerrubarAnalise() throws Exception {
        prepararResposta("""
                {
                  "imageQuality": "SUFICIENTE",
                  "summary": "Achado com códigos desconhecidos.",
                  "findings": [
                    {
                      "elementCode": "CODIGO_INEXISTENTE",
                      "defectCode": "DEFEITO_INEXISTENTE",
                      "criterion": "visual",
                      "area": "parede",
                      "category": "dano",
                      "categoryCode": "OUTRO",
                      "description": "dano qualquer",
                      "evidence": "visível",
                      "impact": "estético",
                      "severity": "ALTA",
                      "confidence": "MEDIA",
                      "recommendation": "reparo",
                      "location": "canto",
                      "guidance": "olhe o dano"
                    }
                  ]
                }
                """);

        JsonNode imagem = objectMapper.readTree(service.analisar(solicitacaoPadrao())).path("images").get(0);

        assertThat(imagem.path("findings")).hasSize(1);
        JsonNode achado = imagem.path("findings").get(0);
        assertThat(achado.path("elementCode").textValue()).isEqualTo("OUTRO");
        assertThat(achado.path("defectCode").textValue()).isEqualTo("OUTRO");
    }

    private void prepararResposta(String json) {
        chatClient.responder(json);
        armazenar("uploads/sala.jpg", MediaType.IMAGE_JPEG, new byte[]{1});
    }

    private void armazenar(String path, MediaType mediaType, byte[] bytes) {
        when(storageService.load(path)).thenReturn(new StoredFile(
                new ByteArrayResource(bytes), mediaType, bytes.length));
    }

    private SolicitacaoAnaliseIa solicitacaoPadrao() {
        return new SolicitacaoAnaliseIa(77L, List.of(evidencia(
                1L,
                10L,
                "Sala integrada",
                CategoriaEvidencia.VISAO_GERAL,
                "uploads/sala.jpg",
                "image/jpeg")));
    }

    private EvidenciaAnaliseIa evidencia(
            Long imagemId,
            Long ambienteId,
            String ambiente,
            CategoriaEvidencia categoria,
            String path,
            String contentType) {
        return new EvidenciaAnaliseIa(
                imagemId, ambienteId, ambiente, categoria, path, contentType);
    }

    private GenericChatRequest genericRequest(ChatRequest request) {
        return (GenericChatRequest) request.getChatDetails().getChatRequest();
    }

    private String textoDa(ChatRequest request) {
        UserMessage message = (UserMessage) genericRequest(request).getMessages().get(0);
        return message.getContent().stream()
                .filter(TextContent.class::isInstance)
                .map(TextContent.class::cast)
                .map(TextContent::getText)
                .findFirst()
                .orElseThrow();
    }

    private ImageContent imagemDa(ChatRequest request) {
        UserMessage message = (UserMessage) genericRequest(request).getMessages().get(0);
        return message.getContent().stream()
                .filter(ImageContent.class::isInstance)
                .map(ImageContent.class::cast)
                .findFirst()
                .orElseThrow();
    }

    private BmcException excecaoOci(int status, boolean timeout) {
        BmcException exception = mock(BmcException.class);
        when(exception.getStatusCode()).thenReturn(status);
        when(exception.isTimeout()).thenReturn(timeout);
        return exception;
    }

    private static ChatResponse resposta(String json) {
        List<ChatContent> contents = List.of(TextContent.builder().text(json).build());
        AssistantMessage message = AssistantMessage.builder().content(contents).build();
        ChatChoice choice = ChatChoice.builder().index(0).message(message).build();
        GenericChatResponse generic = GenericChatResponse.builder()
                .choices(List.of(choice))
                .build();
        ChatResult result = ChatResult.builder()
                .modelId("google.gemini-2.5-flash")
                .chatResponse(generic)
                .build();
        return ChatResponse.builder()
                .__httpStatusCode__(200)
                .opcRequestId("req-oci-1")
                .chatResult(result)
                .build();
    }

    @Test
    void deveConverterBox2dEmAreaMarcadaComSucesso() throws Exception {
        String respostaComBox2d = """
                {
                  "imageQuality": "SUFICIENTE",
                  "summary": "Parede com tomada.",
                  "findings": [
                    {
                      "elementCode": "ELETRICA_TOMADA",
                      "defectCode": "PECA_FALTANDO",
                      "criterion": "fios expostos",
                      "area": "parede",
                      "category": "eletrica",
                      "categoryCode": "ELETRICA",
                      "description": "Ponto de tomada sem espelho",
                      "evidence": "caixa aberta",
                      "impact": "risco de choque",
                      "severity": "ALTA",
                      "confidence": "ALTA",
                      "recommendation": "Instalar espelho de tomada",
                      "location": "parede",
                      "guidance": "Verifique a tomada",
                      "box_2d": [100, 200, 500, 800]
                    }
                  ]
                }
                """;
        chatClient.responder(respostaComBox2d);
        armazenar("uploads/tomada.jpg", MediaType.IMAGE_JPEG, new byte[]{1, 2, 3});
        SolicitacaoAnaliseIa solicitacao = new SolicitacaoAnaliseIa(1L, List.of(
                evidencia(10L, 100L, "Quarto", CategoriaEvidencia.DETALHE, "uploads/tomada.jpg", "image/jpeg")));

        String json = service.analisar(solicitacao);
        JsonNode finding = objectMapper.readTree(json).path("images").get(0).path("findings").get(0);
        JsonNode boundingBox = finding.path("boundingBox");

        assertThat(boundingBox.path("x").asDouble()).isEqualTo(0.2);
        assertThat(boundingBox.path("y").asDouble()).isEqualTo(0.1);
        assertThat(boundingBox.path("width").asDouble()).isEqualTo(0.6);
        assertThat(boundingBox.path("height").asDouble()).isEqualTo(0.4);
    }

    @Test
    void deveTratarBox2dNuloOuInvalidoComoAreaMarcadaAusente() throws Exception {
        String respostaSemBox2d = """
                {
                  "imageQuality": "SUFICIENTE",
                  "summary": "Parede normal.",
                  "findings": [
                    {
                      "elementCode": "PAREDE",
                      "defectCode": "MANCHA",
                      "criterion": "sombra",
                      "area": "parede",
                      "category": "pintura",
                      "categoryCode": "PINTURA",
                      "description": "Sombra suave",
                      "evidence": "luz",
                      "impact": "nenhum",
                      "severity": "BAIXA",
                      "confidence": "BAIXA",
                      "recommendation": "Nenhuma acao",
                      "location": "parede",
                      "guidance": "Sem acao",
                      "box_2d": null
                    }
                  ]
                }
                """;
        chatClient.responder(respostaSemBox2d);
        armazenar("uploads/parede.jpg", MediaType.IMAGE_JPEG, new byte[]{1, 2, 3});
        SolicitacaoAnaliseIa solicitacao = new SolicitacaoAnaliseIa(1L, List.of(
                evidencia(11L, 101L, "Sala", CategoriaEvidencia.VISAO_GERAL, "uploads/parede.jpg", "image/jpeg")));

        String json = service.analisar(solicitacao);
        JsonNode finding = objectMapper.readTree(json).path("images").get(0).path("findings").get(0);
        assertThat(finding.get("boundingBox").isNull()).isTrue();
    }

    private static final class FakeChatClient implements OciGenAiChatClient {
        private final List<ChatRequest> requisicoes = new ArrayList<>();
        private final ArrayDeque<Object> respostas = new ArrayDeque<>();

        void responder(String json) {
            respostas.add(resposta(json));
        }

        void falhar(RuntimeException exception) {
            respostas.add(exception);
        }

        ChatRequest ultimaRequisicao() {
            return requisicoes.get(requisicoes.size() - 1);
        }

        @Override
        public ChatResponse chat(ChatRequest request) {
            requisicoes.add(request);
            Object proxima = respostas.remove();
            if (proxima instanceof RuntimeException exception) {
                throw exception;
            }
            return (ChatResponse) proxima;
        }
    }
}
