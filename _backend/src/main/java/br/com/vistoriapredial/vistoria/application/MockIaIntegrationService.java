package br.com.vistoriapredial.vistoria.application;

import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoria;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory.MetadadosExecucao;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory.ObservacaoAchado;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory.ObservacaoImagem;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory.OpcaoResposta;
import br.com.vistoriapredial.vistoria.application.ia.ComparacaoVisualContract;
import br.com.vistoriapredial.vistoria.application.ia.CorrespondenciaRegiao;
import br.com.vistoriapredial.vistoria.application.ia.EvidenciaAnaliseIa;
import br.com.vistoriapredial.vistoria.application.ia.ResultadoComparacao;
import br.com.vistoriapredial.vistoria.application.ia.ResultadoComparacaoIa;
import br.com.vistoriapredial.vistoria.application.ia.SolicitacaoComparacaoIa;
import br.com.vistoriapredial.vistoria.application.ia.SolicitacaoAnaliseIa;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Service
@Profile({"test", "demo"})
@ConditionalOnProperty(name = "app.ia.provider", havingValue = "mock")
public class MockIaIntegrationService implements IaIntegrationService {

    private static final String LIMITACAO_DEMO =
            "A execução em modo demo usa dados predefinidos e não interpreta o conteúdo real da foto.";
    private static final String PROMPT_VERSION = "vistoria-demo-v2";

    private final AnaliseVistoriaDocumentFactory documentFactory;
    private final ObjectMapper objectMapper;
    private final Clock clock;

    @Value("${app.ia.mock.fail-all:false}")
    private boolean failAll;

    /** Cenário de comparação quando o caminho da foto não traz marcador explícito. */
    @Value("${app.ia.mock.comparacao:REFORCA_INDICIO}")
    private String cenarioComparacao;

    public MockIaIntegrationService(
            AnaliseVistoriaDocumentFactory documentFactory,
            ObjectMapper objectMapper,
            Clock clock) {
        this.documentFactory = documentFactory;
        this.objectMapper = objectMapper;
        this.clock = clock;
    }

    @Override
    public String analisar(SolicitacaoAnaliseIa solicitacao) {
        if (solicitacao == null) {
            throw new IllegalArgumentException("A solicitação de análise é obrigatória.");
        }
        if (failAll || solicitacao.evidencias().stream()
                .map(EvidenciaAnaliseIa::storagePath)
                .anyMatch(path -> path.contains("trigger-fail"))) {
            throw new IllegalStateException("Falha simulada do provedor de IA.");
        }

        List<ObservacaoImagem> observacoes = new ArrayList<>();
        for (int index = 0; index < solicitacao.evidencias().size(); index++) {
            observacoes.add(criarCenario(solicitacao.evidencias().get(index), index));
        }

        return documentFactory.criar(
                solicitacao,
                new MetadadosExecucao(
                        "mock",
                        "fixture-visual-v2",
                        PROMPT_VERSION,
                        "mock-demo-" + solicitacao.vistoriaId(),
                        Instant.now(clock)),
                observacoes);
    }

    @Override
    public String analisarImagem(Long vistoriaId, EvidenciaAnaliseIa evidencia) {
        if (vistoriaId == null || evidencia == null) {
            throw new IllegalArgumentException("Vistoria e evidência são obrigatórias.");
        }
        if (failAll || evidencia.storagePath().contains("trigger-fail")) {
            throw new IllegalStateException("Falha simulada do provedor de IA.");
        }
        ObservacaoImagem observacao = criarCenario(evidencia, (int) (evidencia.imagemId() % 4));
        try {
            return objectMapper.writeValueAsString(observacao);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException(
                    "Não foi possível serializar a observação da imagem.", exception);
        }
    }

    @Override
    public boolean suportaComparacao() {
        return true;
    }

    /**
     * Comparação simulada e determinística. O cenário vem de um marcador no caminho do
     * detalhe (usado por fixtures de teste) ou da propriedade {@code app.ia.mock.comparacao};
     * nunca de contagem de uploads. Não interpreta a foto real.
     */
    @Override
    public ResultadoComparacaoIa comparar(SolicitacaoComparacaoIa solicitacao) {
        String caminho = solicitacao.detalhe().storagePath();
        String cenario = cenarioDe(caminho);
        if (failAll || "FALHA".equals(cenario)) {
            throw new IllegalStateException("Falha simulada do provedor de IA.");
        }
        return switch (cenario) {
            case "REFORCA_INDICIO" -> comparacao(solicitacao, CorrespondenciaRegiao.MESMA_REGIAO,
                    ResultadoComparacao.REFORCA_INDICIO, List.of(0),
                    detalheSuficiente(caminho, List.of(achadoDoDetalhe())));
            case "NAO_SUSTENTA_INDICIO" -> comparacao(solicitacao, CorrespondenciaRegiao.MESMA_REGIAO,
                    ResultadoComparacao.NAO_SUSTENTA_INDICIO, List.of(), detalheSuficiente(caminho, List.of()));
            case "OUTRA_REGIAO" -> comparacao(solicitacao, CorrespondenciaRegiao.OUTRA_REGIAO,
                    ResultadoComparacao.INCONCLUSIVO, List.of(), detalheSuficiente(caminho, List.of()));
            case "INCONCLUSIVO" -> comparacao(solicitacao, CorrespondenciaRegiao.INCERTA,
                    ResultadoComparacao.INCONCLUSIVO, List.of(), detalheInsuficiente(caminho));
            default -> throw new IllegalStateException("Cenário de comparação desconhecido: " + cenario);
        };
    }

    private String cenarioDe(String caminho) {
        if (caminho.contains("comparacao-falha")) return "FALHA";
        if (caminho.contains("comparacao-reforca")) return "REFORCA_INDICIO";
        if (caminho.contains("comparacao-nao-sustenta")) return "NAO_SUSTENTA_INDICIO";
        if (caminho.contains("comparacao-outra-regiao")) return "OUTRA_REGIAO";
        if (caminho.contains("comparacao-inconclusivo")) return "INCONCLUSIVO";
        return cenarioComparacao == null ? "REFORCA_INDICIO" : cenarioComparacao.strip();
    }

    private ResultadoComparacaoIa comparacao(SolicitacaoComparacaoIa solicitacao, CorrespondenciaRegiao correspondencia,
            ResultadoComparacao resultado, List<Integer> indices, ObservacaoImagem detalhe) {
        return new ResultadoComparacaoIa(solicitacao.complementoId(), solicitacao.origem(), detalhe, correspondencia,
                resultado, indices, List.of(LIMITACAO_DEMO), modelo(), ComparacaoVisualContract.PROMPT_VERSION);
    }

    private ObservacaoImagem detalheSuficiente(String caminho, List<ObservacaoAchado> achados) {
        return new ObservacaoImagem(caminho, AnaliseVistoria.QualidadeEvidencia.SUFICIENTE,
                "Cenário demonstrativo: detalhe simulado do ponto indicado.", List.of(LIMITACAO_DEMO), null, achados,
                null, List.of("PAREDES"), ComparacaoVisualContract.PROMPT_VERSION, modelo());
    }

    private ObservacaoImagem detalheInsuficiente(String caminho) {
        return new ObservacaoImagem(caminho, AnaliseVistoria.QualidadeEvidencia.INSUFICIENTE,
                "Cenário demonstrativo: o detalhe não permitiu uma conclusão segura.",
                List.of(LIMITACAO_DEMO, "Baixa iluminação simulada reduziu a leitura da superfície."),
                "Fotografe de novo o mesmo ponto, com luz uniforme e a um passo de distância.", List.of(), null,
                List.of(), ComparacaoVisualContract.PROMPT_VERSION, modelo());
    }

    private ObservacaoAchado achadoDoDetalhe() {
        return new ObservacaoAchado("Integridade aparente do revestimento", "parede", "UMIDADE_OU_MOFO_APARENTE",
                "Cenário demonstrativo: o detalhe simulado mostra a mancha escura com contorno definido.",
                "Contorno irregular simulado no acabamento.", "Pode estar associado à degradação do revestimento.",
                AnaliseVistoria.GravidadeAchado.MEDIA, AnaliseVistoria.ConfiancaAchado.MEDIA,
                "Verificar a origem da umidade presencialmente.", "Parede principal do ambiente (simulação)", null,
                new AnaliseVistoria.AreaMarcada(0.25, 0.30, 0.45, 0.35), "UMIDADE_INFILTRACAO", null,
                List.<OpcaoResposta>of(), "PAREDES", "UMIDADE_MOFO");
    }

    @Override
    public String provedor() {
        return "mock";
    }

    @Override
    public String modelo() {
        return "fixture-visual-v2";
    }

    @Override
    public String versaoPrompt() {
        return PROMPT_VERSION;
    }

    private ObservacaoImagem criarCenario(EvidenciaAnaliseIa evidencia, int index) {
        return switch (index % 4) {
            case 0 -> cenarioUmidade(evidencia);
            case 1 -> cenarioFissura(evidencia);
            case 2 -> cenarioSemAchados(evidencia);
            default -> cenarioInconclusivo(evidencia);
        };
    }

    private ObservacaoImagem cenarioUmidade(EvidenciaAnaliseIa evidencia) {
        List<String> elementosVisiveis = List.of("TETO_FORRO", "PAREDES");
        return new ObservacaoImagem(
                evidencia.storagePath(),
                AnaliseVistoria.QualidadeEvidencia.SUFICIENTE,
                "Cenário demonstrativo: foram simulados indícios visuais de umidade ou mofo em "
                        + evidencia.ambienteNome() + ".",
                List.of(LIMITACAO_DEMO, "A origem e a extensão da umidade exigem avaliação presencial."),
                null,
                List.of(new ObservacaoAchado(
                        "Integridade aparente do revestimento",
                        "parede",
                        "UMIDADE_OU_MOFO_APARENTE",
                        "Foram simuladas manchas escuras e irregulares na superfície.",
                        "Distribuição irregular simulada no acabamento da parede.",
                        "O padrão pode estar associado à degradação do revestimento e requer investigação da origem.",
                        AnaliseVistoria.GravidadeAchado.ALTA,
                        AnaliseVistoria.ConfiancaAchado.ALTA,
                        "Verificar a origem da umidade e realizar avaliação presencial antes de qualquer reparo.",
                        "Parede principal do ambiente (simulação)",
                        "Identifiquei uma possível mancha de umidade na parede (simulação). Pode tocar a região "
                                + "pra sentir se está úmida, ou passar a lanterna rente à parede pra ver melhor o relevo?",
                        new AnaliseVistoria.AreaMarcada(0.30, 0.35, 0.40, 0.30),
                        "UMIDADE_INFILTRACAO",
                        "A mancha está úmida ao toque?",
                        List.of(
                                new AnaliseVistoriaDocumentFactory.OpcaoResposta("Está úmida", "CONCORDO", "Está úmida ao toque."),
                                new AnaliseVistoriaDocumentFactory.OpcaoResposta("Só escurecida", "CONTEXTO_ADICIONAL", "Está escurecida, mas não úmida ao toque."),
                                new AnaliseVistoriaDocumentFactory.OpcaoResposta("Não é mancha", "CONTESTO", "Não é uma mancha.")),
                        "PAREDES",
                        "UMIDADE_MOFO")),
                "Identifiquei mancha de umidade na parede principal. Já está registrado, pode seguir para as tomadas.",
                elementosVisiveis);
    }

    private ObservacaoImagem cenarioFissura(EvidenciaAnaliseIa evidencia) {
        List<String> elementosVisiveis = List.of("TETO_FORRO", "PAREDES");
        return new ObservacaoImagem(
                evidencia.storagePath(),
                AnaliseVistoria.QualidadeEvidencia.SUFICIENTE,
                "Cenário demonstrativo: foi simulada uma fissura aparente em "
                        + evidencia.ambienteNome() + ".",
                List.of(LIMITACAO_DEMO, "A profundidade e a atividade da fissura não podem ser medidas por fotografia."),
                null,
                List.of(new ObservacaoAchado(
                        "Continuidade aparente da superfície",
                        "parede",
                        "FISSURA_APARENTE",
                        "Foi simulada uma linha fina e contínua no acabamento.",
                        "Traço linear simulado próximo ao encontro entre parede e teto.",
                        "O indício pode representar movimentação do acabamento e deve ser acompanhado.",
                        AnaliseVistoria.GravidadeAchado.MEDIA,
                        AnaliseVistoria.ConfiancaAchado.MEDIA,
                        "Registrar a evolução e solicitar avaliação presencial se houver aumento ou recorrência.",
                        "Encontro entre parede e teto (simulação)",
                        "Notei uma linha fina no encontro entre parede e teto (simulação), parecendo uma fissura. "
                                + "Dá pra ver se ela já existia antes ou se aumentou nas últimas semanas?",
                        new AnaliseVistoria.AreaMarcada(0.15, 0.05, 0.55, 0.12),
                        "FISSURA",
                        "A fissura está aparente como na foto?",
                        List.of(
                                new AnaliseVistoriaDocumentFactory.OpcaoResposta("Confirmo, está assim", "CONCORDO", "A fissura está como aparece na foto."),
                                new AnaliseVistoriaDocumentFactory.OpcaoResposta("É só marca ou sujeira", "CONTESTO", "É só uma marca ou sujeira, não uma fissura."),
                                new AnaliseVistoriaDocumentFactory.OpcaoResposta("É só na pintura", "CONTEXTO_ADICIONAL", "A fissura parece estar só na pintura.")),
                        "PAREDES",
                        "TRINCA_FISSURA")),
                "Identifiquei uma fissura no encontro com o teto. Já está registrado, pode seguir para o piso.",
                elementosVisiveis);
    }

    private ObservacaoImagem cenarioSemAchados(EvidenciaAnaliseIa evidencia) {
        List<String> elementosVisiveis = List.of("PISO_RODAPE", "TOMADAS_INTERRUPTORES");
        return new ObservacaoImagem(
                evidencia.storagePath(),
                AnaliseVistoria.QualidadeEvidencia.SUFICIENTE,
                "Cenário demonstrativo: a evidência de " + evidencia.ambienteNome()
                        + " foi classificada sem indícios visuais aparentes.",
                List.of(LIMITACAO_DEMO),
                null,
                List.of(),
                "Não vi problema nesta área. Falta fotografar: teto e janela.",
                elementosVisiveis);
    }

    private ObservacaoImagem cenarioInconclusivo(EvidenciaAnaliseIa evidencia) {
        return new ObservacaoImagem(
                evidencia.storagePath(),
                AnaliseVistoria.QualidadeEvidencia.INSUFICIENTE,
                "Cenário demonstrativo: a evidência de " + evidencia.ambienteNome()
                        + " foi classificada como insuficiente para uma conclusão segura.",
                List.of(LIMITACAO_DEMO, "Baixa iluminação simulada reduziu a leitura da superfície."),
                "Refaça a visão geral com iluminação uniforme e mantendo piso, paredes e teto visíveis.",
                List.of(),
                "Ficou escura e não dá para ver os detalhes. Acenda a luz e fotografe de novo, a um passo de distância.",
                List.of());
    }
}
