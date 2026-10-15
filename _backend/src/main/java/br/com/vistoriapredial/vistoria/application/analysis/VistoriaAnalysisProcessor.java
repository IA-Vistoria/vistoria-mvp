package br.com.vistoriapredial.vistoria.application.analysis;

import br.com.vistoriapredial.vistoria.application.IaIntegrationService;
import br.com.vistoriapredial.vistoria.application.ia.EvidenciaAnaliseIa;
import br.com.vistoriapredial.vistoria.application.ia.SolicitacaoAnaliseIa;
import br.com.vistoriapredial.vistoria.domain.AmbienteVistoria;
import br.com.vistoriapredial.vistoria.domain.ElementoInspecao;
import br.com.vistoriapredial.vistoria.domain.ImagemVistoria;
import br.com.vistoriapredial.vistoria.domain.TipoImovel;
import br.com.vistoriapredial.vistoria.domain.Vistoria;
import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import br.com.vistoriapredial.vistoria.persistence.VistoriaRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.function.Supplier;

/**
 * Monta a análise final da vistoria a partir dos resultados por imagem (ver
 * {@link ImagemAnaliseService}), reaproveitando o que já foi calculado
 * durante a captura em vez de chamar o provedor de IA de novo para tudo.
 * Imagens que ainda não foram processadas (ou que falharam antes) são
 * processadas agora mesmo, como rede de segurança.
 */
@Service
public class VistoriaAnalysisProcessor {

    private static final Logger LOGGER = LoggerFactory.getLogger(VistoriaAnalysisProcessor.class);

    private final VistoriaRepository repository;
    private final IaIntegrationService iaIntegrationService;
    private final ImagemAnaliseService imagemAnaliseService;
    private final AnaliseVistoriaDocumentFactory documentFactory;
    private final PreLaudoParser parser;
    private final TransactionTemplate transactionTemplate;
    private final Clock clock;
    private final Supplier<String> analysisIdSupplier;
    private ComplementoAnaliseService complementoAnalise;

    @Autowired(required = false)
    void setComplementoAnalise(ComplementoAnaliseService complementoAnalise) {
        this.complementoAnalise = complementoAnalise;
    }

    @Autowired
    public VistoriaAnalysisProcessor(
            VistoriaRepository repository,
            IaIntegrationService iaIntegrationService,
            ImagemAnaliseService imagemAnaliseService,
            AnaliseVistoriaDocumentFactory documentFactory,
            PreLaudoParser parser,
            TransactionTemplate transactionTemplate,
            Clock clock) {
        this(
                repository,
                iaIntegrationService,
                imagemAnaliseService,
                documentFactory,
                parser,
                transactionTemplate,
                clock,
                () -> UUID.randomUUID().toString());
    }

    VistoriaAnalysisProcessor(
            VistoriaRepository repository,
            IaIntegrationService iaIntegrationService,
            ImagemAnaliseService imagemAnaliseService,
            AnaliseVistoriaDocumentFactory documentFactory,
            PreLaudoParser parser,
            TransactionTemplate transactionTemplate,
            Clock clock,
            Supplier<String> analysisIdSupplier) {
        this.repository = repository;
        this.iaIntegrationService = iaIntegrationService;
        this.imagemAnaliseService = imagemAnaliseService;
        this.documentFactory = documentFactory;
        this.parser = parser;
        this.transactionTemplate = transactionTemplate;
        this.clock = clock;
        this.analysisIdSupplier = analysisIdSupplier;
    }

    public void process(Long vistoriaId) {
        Instant inicio = clock.instant();
        String provedor = valorSeguro(iaIntegrationService.provedor());
        String modelo = valorSeguro(iaIntegrationService.modelo());
        LOGGER.info(
                "Análise iniciada: vistoria={}, analise=nao_disponivel, provedor={}, modelo={}, categoria=INICIADA, duracaoMs=0",
                vistoriaId, provedor, modelo);
        AnalisePendente pendente;
        try {
            pendente = transactionTemplate.execute(status -> repository.findById(vistoriaId)
                    .filter(vistoria -> vistoria.getStatus() == VistoriaStatus.AGUARDANDO_IA)
                    .map(vistoria -> new AnalisePendente(
                            vistoria,
                            criarSolicitacao(vistoria)))
                    .orElse(null));
        } catch (RuntimeException exception) {
            LOGGER.warn(
                    "Análise falhou: vistoria={}, analise=nao_disponivel, provedor={}, modelo={}, categoria=CONTEXTO_INVALIDO, duracaoMs={}",
                    vistoriaId, provedor, modelo, duracao(inicio));
            persistFailure(vistoriaId);
            return;
        }
        if (pendente == null) {
            LOGGER.info(
                    "Análise ignorada: vistoria={}, analise=nao_disponivel, provedor={}, modelo={}, categoria=EVENTO_IGNORADO, duracaoMs={}",
                    vistoriaId, provedor, modelo, duracao(inicio));
            return;
        }

        String rawAnalysis;
        AnaliseVistoria analise;
        try {
            List<AnaliseVistoriaDocumentFactory.ObservacaoImagem> observacoes = pendente.solicitacao().evidencias()
                    .stream()
                    .map(evidencia -> imagemAnaliseService.obterResultado(evidencia.imagemId()))
                    .toList();
            List<AnaliseVistoria.ComplementoAnalise> complementos = complementoAnalise == null
                    ? List.of()
                    : transactionTemplate.execute(status -> complementoAnalise.snapshotsDaVistoria(vistoriaId));
            AnaliseVistoriaDocumentFactory.MetadadosExecucao execucao = new AnaliseVistoriaDocumentFactory.MetadadosExecucao(
                    provedor,
                    modelo,
                    valorSeguro(iaIntegrationService.versaoPrompt()),
                    analysisIdSupplier.get(),
                    clock.instant());
            rawAnalysis = complementos.isEmpty()
                    ? documentFactory.criar(pendente.solicitacao(), execucao, observacoes)
                    : documentFactory.criar(pendente.solicitacao(), execucao, observacoes, complementos);
            analise = parser.parse(pendente.snapshot(), rawAnalysis);
        } catch (RuntimeException exception) {
            LOGGER.warn(
                    "Análise falhou: vistoria={}, analise=nao_disponivel, provedor={}, modelo={}, categoria={}, duracaoMs={}",
                    vistoriaId, provedor, modelo, categoriaFalha(exception), duracao(inicio));
            persistFailure(vistoriaId);
            return;
        }

        Boolean persisted = transactionTemplate.execute(status -> repository.findById(vistoriaId)
                    .filter(vistoria -> vistoria.getStatus() == VistoriaStatus.AGUARDANDO_IA)
                    .map(vistoria -> {
                        vistoria.registrarAnalise(rawAnalysis, LocalDateTime.now(clock));
                        repository.saveAndFlush(vistoria);
                        return true;
                    })
                    .orElse(false));
        String analysisId = analise.execucao() == null
                ? "nao_disponivel"
                : valorSeguro(analise.execucao().identificadorAnalise());
        String categoria = analise.resultadoGeral() == null
                ? "RESULTADO_INDISPONIVEL"
                : analise.resultadoGeral().name();
        if (!Boolean.TRUE.equals(persisted)) {
            LOGGER.info(
                    "Análise descartada: vistoria={}, analise={}, provedor={}, modelo={}, categoria=RESULTADO_DESCARTADO, duracaoMs={}",
                    vistoriaId, analysisId, provedor, modelo, duracao(inicio));
            return;
        }
        LOGGER.info(
                "Análise concluída: vistoria={}, analise={}, provedor={}, modelo={}, categoria={}, duracaoMs={}",
                vistoriaId, analysisId, provedor, modelo, categoria, duracao(inicio));
    }

    private String categoriaFalha(RuntimeException exception) {
        if (exception instanceof br.com.vistoriapredial.integration.oci.genai.OciGenAiIntegrationException oci) {
            return oci.getCategoria().name();
        }
        return "FALHA_NAO_CLASSIFICADA";
    }

    private long duracao(Instant inicio) {
        return Math.max(0, Duration.between(inicio, clock.instant()).toMillis());
    }

    private String valorSeguro(String valor) {
        return valor == null || valor.isBlank() ? "nao_informado" : valor;
    }

    private SolicitacaoAnaliseIa criarSolicitacao(Vistoria vistoria) {
        List<EvidenciaAnaliseIa> evidencias = vistoria.getImagens().stream()
                .map(imagem -> criarEvidencia(imagem, vistoria))
                .toList();
        return new SolicitacaoAnaliseIa(vistoria.getId(), evidencias);
    }

    private EvidenciaAnaliseIa criarEvidencia(ImagemVistoria imagem, Vistoria vistoria) {
        AmbienteVistoria ambiente = imagem.getAmbiente();
        if (ambiente == null) {
            throw new IllegalArgumentException(
                    "Toda evidência enviada à IA deve possuir ambiente.");
        }
        TipoImovel tipoImovel = vistoria != null ? vistoria.getTipoImovel() : null;
        List<String> elementosSugeridos = ElementoInspecao.elementosPara(ambiente.getTipo())
                .stream().map(Enum::name).toList();
        List<String> elementosDispensados = ambiente.getElementosDispensados().stream()
                .map(Enum::name)
                .toList();
        return new EvidenciaAnaliseIa(
                imagem.getId(),
                ambiente.getId(),
                ambiente.getNome(),
                imagem.getCategoria(),
                imagem.getUrl(),
                contentType(imagem.getUrl()),
                ambiente.getTipo(),
                tipoImovel,
                elementosSugeridos,
                List.of(),
                List.of(),
                new EvidenciaAnaliseIa.FotosNoAmbiente(0, 0),
                List.of(),
                List.of(),
                imagem.getElementoAlvo() == null ? null : imagem.getElementoAlvo().name(),
                elementosDispensados);
    }

    private String contentType(String storagePath) {
        if (storagePath == null) {
            throw new IllegalArgumentException("O caminho da evidência é obrigatório.");
        }
        String normalized = storagePath.toLowerCase(Locale.ROOT);
        if (normalized.endsWith(".jpg") || normalized.endsWith(".jpeg")) {
            return "image/jpeg";
        }
        if (normalized.endsWith(".png")) {
            return "image/png";
        }
        if (normalized.endsWith(".webp")) {
            return "image/webp";
        }
        throw new IllegalArgumentException(
                "O tipo da evidência não é compatível com a análise por IA.");
    }

    private void persistFailure(Long vistoriaId) {
        transactionTemplate.execute(status -> {
            repository.findById(vistoriaId)
                    .filter(vistoria -> vistoria.getStatus() == VistoriaStatus.AGUARDANDO_IA)
                    .ifPresent(vistoria -> {
                        vistoria.falharAnalise();
                        repository.saveAndFlush(vistoria);
                    });
            return null;
        });
    }

    private record AnalisePendente(
            Vistoria snapshot,
            SolicitacaoAnaliseIa solicitacao) {
    }
}
