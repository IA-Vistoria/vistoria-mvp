package br.com.vistoriapredial.integration.gemini;

import br.com.vistoriapredial.storage.StorageService;
import br.com.vistoriapredial.vistoria.application.IaIntegrationService;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoria;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory;
import br.com.vistoriapredial.vistoria.application.ia.EvidenciaAnaliseIa;
import br.com.vistoriapredial.vistoria.application.ia.SolicitacaoAnaliseIa;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.http.MediaType;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import javax.imageio.ImageIO;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.Clock;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public class GeminiIntegrationService implements IaIntegrationService {
    private static final int MAX_IMAGE_BYTES = 7 * 1024 * 1024;
    private static final int MAX_RESPONSE_BYTES = 1024 * 1024;
    private final StorageService storage;
    private final ObjectMapper mapper;
    private final AnaliseVistoriaDocumentFactory factory;
    private final Clock clock;
    private final GeminiProperties properties;
    private final RestClient client;

    public GeminiIntegrationService(StorageService storage, ObjectMapper mapper,
            AnaliseVistoriaDocumentFactory factory, Clock clock, GeminiProperties properties, RestClient client) {
        this.storage = storage;
        this.mapper = mapper;
        this.factory = factory;
        this.clock = clock;
        this.properties = properties;
        this.client = client;
    }

    @Override public String provedor() { return "gemini"; }
    @Override public String modelo() { return properties.modelId(); }
    @Override public String versaoPrompt() { return GeminiVisualContract.PROMPT_VERSION; }

    @Override
    public String analisar(SolicitacaoAnaliseIa solicitacao) {
        var observations = new ArrayList<AnaliseVistoriaDocumentFactory.ObservacaoImagem>();
        for (var evidence : solicitacao.evidencias()) observations.add(observar(evidence));
        return factory.criar(solicitacao, new AnaliseVistoriaDocumentFactory.MetadadosExecucao(
                provedor(), modelo(), versaoPrompt(), UUID.randomUUID().toString(), clock.instant()), observations);
    }

    @Override
    public String analisarImagem(Long vistoriaId, EvidenciaAnaliseIa evidencia) {
        try {
            return mapper.writeValueAsString(observar(evidencia));
        } catch (IOException exception) {
            throw failure("IA_INVALID_RESPONSE");
        }
    }

    private AnaliseVistoriaDocumentFactory.ObservacaoImagem observar(EvidenciaAnaliseIa evidencia) {
        try {
            var contexto = new LinkedHashMap<String, Object>();
            contexto.put("ambiente", evidencia.ambienteNome());
            contexto.put("categoria", evidencia.categoria().name());
            contexto.put("elementosSugeridos", evidencia.elementosSugeridos());
            contexto.put("jaFotografados", evidencia.jaFotografados());
            contexto.put("observacoesAnteriores", evidencia.observacoesAnteriores());
            var payload = Map.of(
                    "systemInstruction", Map.of("parts", List.of(Map.of("text", GeminiVisualContract.SYSTEM))),
                    "contents", List.of(Map.of("role", "user", "parts", List.of(
                            Map.of("text", mapper.writeValueAsString(contexto)),
                            Map.of("inlineData", Map.of("mimeType", "image/jpeg", "data", carregar(evidencia)))))),
                    "generationConfig", Map.of("responseMimeType", "application/json",
                            "responseSchema", GeminiVisualContract.schema(), "maxOutputTokens", 8192));
            JsonNode envelope = mapper.readTree(enviar(payload));
            JsonNode candidates = envelope.path("candidates");
            if (!candidates.isArray() || candidates.size() != 1
                    || !"STOP".equals(candidates.get(0).path("finishReason").asText())) throw failure("IA_INVALID_RESPONSE");
            var text = new StringBuilder();
            for (var part : candidates.get(0).path("content").path("parts")) {
                if (!part.path("thought").asBoolean() && part.path("text").isTextual()) {
                    text.append(part.path("text").asText());
                }
            }
            JsonNode visual = mapper.readTree(text.toString());
            if (visual == null || !visual.isObject() || !visual.path("achados").isArray()
                    || !visual.path("limitacoes").isArray() || !visual.path("elementosVisiveis").isArray()
                    || visual.path("achados").size() > 20 || !visual.hasNonNull("qualidade")
                    || !visual.hasNonNull("resumo")) throw failure("IA_INVALID_RESPONSE");
            var quality = AnaliseVistoria.QualidadeEvidencia.valueOf(visual.path("qualidade").asText());
            if (quality == AnaliseVistoria.QualidadeEvidencia.INSUFICIENTE
                    && (!visual.path("achados").isEmpty() || visual.path("orientacaoNovaCaptura").asText("").isBlank())) {
                throw failure("IA_INVALID_RESPONSE");
            }
            var findings = new ArrayList<AnaliseVistoriaDocumentFactory.ObservacaoAchado>();
            for (JsonNode node : visual.path("achados")) {
                JsonNode box = node.get("box_2d");
                var findingNode = node.deepCopy();
                ((com.fasterxml.jackson.databind.node.ObjectNode) findingNode).remove("box_2d");
                var finding = mapper.readerFor(AnaliseVistoriaDocumentFactory.ObservacaoAchado.class)
                        .with(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES).readValue(findingNode);
                AnaliseVistoriaDocumentFactory.ObservacaoAchado achado = (AnaliseVistoriaDocumentFactory.ObservacaoAchado) finding;
                findings.add(new AnaliseVistoriaDocumentFactory.ObservacaoAchado(achado.criterio(), achado.area(),
                        achado.tipo(), achado.descricao(), achado.evidencia(), achado.impacto(), achado.gravidade(),
                        achado.confianca(), achado.recomendacao(), achado.localizacao(), null, area(box),
                        achado.categoriaCodigo(), null, List.of(), achado.elementCode(), achado.defectCode()));
            }
            return new AnaliseVistoriaDocumentFactory.ObservacaoImagem(evidencia.storagePath(), quality,
                    visual.path("resumo").asText(), textos(visual.path("limitacoes")),
                    visual.path("orientacaoNovaCaptura").asText(null), findings, null,
                    textos(visual.path("elementosVisiveis")), versaoPrompt(), modelo());
        } catch (GeminiIntegrationException exception) {
            throw exception;
        } catch (IOException | IllegalArgumentException exception) {
            throw failure("IA_INVALID_RESPONSE");
        }
    }

    private List<String> textos(JsonNode array) {
        var textos = new ArrayList<String>();
        for (JsonNode node : array) {
            if (!node.isTextual() || node.asText().isBlank() || node.asText().length() > 2000) {
                throw failure("IA_INVALID_RESPONSE");
            }
            textos.add(node.asText());
        }
        return List.copyOf(textos);
    }

    private AnaliseVistoria.AreaMarcada area(JsonNode box) {
        if (box == null || !box.isArray() || box.size() != 4) return null;
        for (var n : box) if (!n.isIntegralNumber() || n.asInt() < 0 || n.asInt() > 1000) return null;
        int y = box.get(0).asInt(), x = box.get(1).asInt();
        int ymax = box.get(2).asInt(), xmax = box.get(3).asInt();
        if (ymax <= y || xmax <= x) return null;
        return new AnaliseVistoria.AreaMarcada(x / 1000.0, y / 1000.0, (xmax - x) / 1000.0, (ymax - y) / 1000.0);
    }

    private String enviar(Map<String, ?> body) {
        for (int attempt = 1; attempt <= properties.maxAttempts(); attempt++) {
            try {
                return client.post().uri("/models/{model}:generateContent", modelo())
                        .contentType(MediaType.APPLICATION_JSON).body(body).exchange((request, response) -> {
                            int status = response.getStatusCode().value();
                            if (status == 401 || status == 403) throw failure("IA_AUTHENTICATION");
                            if (status == 429) throw failure("IA_RATE_LIMIT");
                            if (status >= 500) throw failure("IA_UNAVAILABLE");
                            if (status != 200) throw failure("IA_REQUEST_REJECTED");
                            byte[] bytes = response.getBody().readNBytes(MAX_RESPONSE_BYTES + 1);
                            if (bytes.length > MAX_RESPONSE_BYTES) throw failure("IA_INVALID_RESPONSE");
                            return new String(bytes, java.nio.charset.StandardCharsets.UTF_8);
                        });
            } catch (GeminiIntegrationException exception) {
                boolean transientFailure = "IA_RATE_LIMIT".equals(exception.category())
                        || "IA_UNAVAILABLE".equals(exception.category());
                if (!transientFailure || attempt == properties.maxAttempts()) throw exception;
                try {
                    Thread.sleep(properties.retryDelayMs());
                } catch (InterruptedException interrupted) {
                    Thread.currentThread().interrupt();
                    throw failure("IA_INTERRUPTED");
                }
            } catch (RestClientException exception) {
                throw failure("IA_TRANSPORT_ERROR");
            }
        }
        throw failure("IA_UNAVAILABLE");
    }

    private String carregar(EvidenciaAnaliseIa evidence) throws IOException {
        var file = storage.load(evidence.storagePath());
        if (file.length() > MAX_IMAGE_BYTES) throw failure("IA_IMAGE_TOO_LARGE");
        byte[] original;
        try (var input = file.resource().getInputStream()) { original = input.readNBytes(MAX_IMAGE_BYTES + 1); }
        if (original.length > MAX_IMAGE_BYTES) throw failure("IA_IMAGE_TOO_LARGE");
        BufferedImage image = ImageIO.read(new ByteArrayInputStream(original));
        if (image == null) throw failure("IA_UNSUPPORTED_IMAGE");
        double scale = Math.min(1.0, 1920.0 / Math.max(image.getWidth(), image.getHeight()));
        var resized = new BufferedImage(Math.max(1, (int) (image.getWidth() * scale)),
                Math.max(1, (int) (image.getHeight() * scale)), BufferedImage.TYPE_INT_RGB);
        var graphics = resized.createGraphics();
        try {
            graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            graphics.drawImage(image, 0, 0, resized.getWidth(), resized.getHeight(), null);
        } finally { graphics.dispose(); }
        var output = new ByteArrayOutputStream();
        if (!ImageIO.write(resized, "jpg", output)) throw failure("IA_UNSUPPORTED_IMAGE");
        return Base64.getEncoder().encodeToString(output.toByteArray());
    }

    private GeminiIntegrationException failure(String category) { return new GeminiIntegrationException(category); }
}
