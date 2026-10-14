package br.com.vistoriapredial.integration.oci.genai;

import br.com.vistoriapredial.integration.oci.genai.config.OciGenAiProperties;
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
import com.oracle.bmc.generativeaiinference.model.AssistantMessage;
import com.oracle.bmc.generativeaiinference.model.ChatChoice;
import com.oracle.bmc.generativeaiinference.model.ChatContent;
import com.oracle.bmc.generativeaiinference.model.ChatResult;
import com.oracle.bmc.generativeaiinference.model.GenericChatRequest;
import com.oracle.bmc.generativeaiinference.model.GenericChatResponse;
import com.oracle.bmc.generativeaiinference.model.ImageContent;
import com.oracle.bmc.generativeaiinference.model.TextContent;
import com.oracle.bmc.generativeaiinference.model.UserMessage;
import com.oracle.bmc.generativeaiinference.requests.ChatRequest;
import com.oracle.bmc.generativeaiinference.responses.ChatResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;

import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Comparação original + detalhe na OCI: uma chamada com duas imagens, sem acesso real à OCI. */
class OciGenAiComparacaoTest {

    private static final String HASH = "e".repeat(64);
    private final ObjectMapper mapper = new ObjectMapper();
    private final UUID complementoId = UUID.randomUUID();
    private final List<ChatRequest> requisicoes = new ArrayList<>();
    private String respostaDoModelo;
    private OciGenAiIntegrationService service;

    @BeforeEach
    void setUp() {
        StorageService storage = mock(StorageService.class);
        byte[] bytes = new byte[]{1, 2, 3};
        for (String path : List.of("uploads/original.jpg", "uploads/detalhe.jpg")) {
            when(storage.load(path)).thenReturn(new StoredFile(new ByteArrayResource(bytes), MediaType.IMAGE_JPEG, bytes.length));
        }
        OciGenAiProperties properties = new OciGenAiProperties();
        properties.setCompartmentId("ocid1.compartment.oc1..vistoria");
        OciGenAiChatClient cliente = request -> {
            requisicoes.add(request);
            return resposta(respostaDoModelo);
        };
        service = new OciGenAiIntegrationService(storage, cliente, properties,
                new AnaliseVistoriaDocumentFactory(mapper, new ResultadoAnaliseCalculator()), mapper,
                Clock.systemUTC(), () -> "analise-1");
    }

    private SolicitacaoComparacaoIa pedido() {
        var original = new EvidenciaAnaliseIa(1L, 10L, "Sala", CategoriaEvidencia.VISAO_GERAL, "uploads/original.jpg", "image/jpeg");
        var detalhe = new EvidenciaAnaliseIa(2L, 10L, "Sala", CategoriaEvidencia.DETALHE, "uploads/detalhe.jpg", "image/jpeg");
        var achado = new ObservacaoAchado("Parede", "parede", "umidade", "Mancha escura", "Mancha", "Pode indicar umidade",
                AnaliseVistoria.GravidadeAchado.MEDIA, AnaliseVistoria.ConfiancaAchado.ALTA, "Conferir", "Topo", null, null);
        return new SolicitacaoComparacaoIa(9L, complementoId, new ReferenciaAchado(1L, 0, HASH), original, detalhe, achado);
    }

    private static final String NAO_SUSTENTA = """
            {"correspondencia":"MESMA_REGIAO","resultadoComparacao":"NAO_SUSTENTA_INDICIO","indicesAchadosRelacionados":[],
             "limitacoes":["Somente visual"],"detalhe":{"qualidade":"SUFICIENTE","resumo":"Superfície uniforme","limitacoes":[],
             "orientacaoNovaCaptura":null,"elementosVisiveis":[],"achados":[]}}
            """;

    @Test
    void fazUmaChamadaComDuasImagensRotuladasEPromptComparativoVersionado() {
        respostaDoModelo = NAO_SUSTENTA;

        ResultadoComparacaoIa resultado = service.comparar(pedido());

        assertThat(service.suportaComparacao()).isTrue();
        assertThat(requisicoes).hasSize(1);
        UserMessage mensagem = (UserMessage) ((GenericChatRequest) requisicoes.get(0).getChatDetails().getChatRequest()).getMessages().get(0);
        List<ChatContent> partes = mensagem.getContent();
        assertThat(partes.stream().filter(ImageContent.class::isInstance)).hasSize(2);
        String textos = partes.stream().filter(TextContent.class::isInstance).map(p -> ((TextContent) p).getText())
                .reduce("", (a, b) -> a + "\n" + b);
        assertThat(textos).contains(HASH, complementoId.toString(), ComparacaoVisualContract.PAPEL_ORIGINAL,
                ComparacaoVisualContract.PAPEL_DETALHE, "DADOS NÃO CONFIÁVEIS");
        // Ordem: ... ORIGINAL, imagem, DETALHE, imagem.
        int posOriginal = indiceDoTexto(partes, ComparacaoVisualContract.PAPEL_ORIGINAL);
        int posDetalhe = indiceDoTexto(partes, ComparacaoVisualContract.PAPEL_DETALHE);
        assertThat(partes.get(posOriginal + 1)).isInstanceOf(ImageContent.class);
        assertThat(partes.get(posDetalhe + 1)).isInstanceOf(ImageContent.class);
        assertThat(resultado.resultadoComparacao()).isEqualTo(ResultadoComparacao.NAO_SUSTENTA_INDICIO);
        assertThat(resultado.versaoPrompt()).isEqualTo(ComparacaoVisualContract.PROMPT_VERSION);
        assertThat(resultado.complementoId()).isEqualTo(complementoId);
    }

    @Test
    void respostaSemContratoViraFalhaDeRespostaInvalida() {
        respostaDoModelo = "{\"correspondencia\":\"MESMA_REGIAO\"}";

        assertThatThrownBy(() -> service.comparar(pedido()))
                .isInstanceOf(OciGenAiIntegrationException.class)
                .extracting(e -> ((OciGenAiIntegrationException) e).getCategoria())
                .isEqualTo(OciGenAiFailureCategory.IA_INVALID_RESPONSE);
    }

    @Test
    void imagemAusenteNoStorageFalhaSemChamarOProvider() {
        StorageService vazio = mock(StorageService.class);
        when(vazio.load("uploads/detalhe.jpg")).thenThrow(new IllegalStateException("sumiu"));
        OciGenAiProperties properties = new OciGenAiProperties();
        properties.setCompartmentId("ocid1.compartment.oc1..vistoria");
        List<ChatRequest> chamadas = new ArrayList<>();
        var semStorage = new OciGenAiIntegrationService(vazio, request -> { chamadas.add(request); return resposta(NAO_SUSTENTA); },
                properties, new AnaliseVistoriaDocumentFactory(mapper, new ResultadoAnaliseCalculator()), mapper,
                Clock.systemUTC(), () -> "analise-2");

        assertThatThrownBy(() -> semStorage.comparar(pedido())).isInstanceOf(OciGenAiIntegrationException.class);
        assertThat(chamadas).isEmpty();
    }

    private int indiceDoTexto(List<ChatContent> partes, String trecho) {
        for (int i = 0; i < partes.size(); i++) {
            if (partes.get(i) instanceof TextContent t && t.getText().startsWith("IMAGEM") && t.getText().contains(trecho)) {
                return i;
            }
        }
        throw new AssertionError("Parte de texto com o papel " + trecho + " não encontrada");
    }

    private static ChatResponse resposta(String json) {
        List<ChatContent> contents = List.of(TextContent.builder().text(json).build());
        AssistantMessage message = AssistantMessage.builder().content(contents).build();
        ChatChoice choice = ChatChoice.builder().index(0).message(message).build();
        GenericChatResponse generic = GenericChatResponse.builder().choices(List.of(choice)).build();
        ChatResult result = ChatResult.builder().modelId("google.gemini-2.5-flash").chatResponse(generic).build();
        return ChatResponse.builder().__httpStatusCode__(200).opcRequestId("req-1").chatResult(result).build();
    }
}
