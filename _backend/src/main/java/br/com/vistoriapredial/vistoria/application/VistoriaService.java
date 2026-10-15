package br.com.vistoriapredial.vistoria.application;

import br.com.vistoriapredial.storage.StorageService;
import br.com.vistoriapredial.storage.StoredFile;
import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.vistoria.domain.ImagemVistoria;
import br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem;
import br.com.vistoriapredial.vistoria.domain.AmbienteVistoria;
import br.com.vistoriapredial.vistoria.domain.CategoriaEvidencia;
import br.com.vistoriapredial.vistoria.domain.ElementoInspecao;
import br.com.vistoriapredial.vistoria.domain.Vistoria;
import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import br.com.vistoriapredial.vistoria.application.command.AtualizarRoteiroCommand;
import br.com.vistoriapredial.vistoria.application.command.CriarVistoriaCommand;
import br.com.vistoriapredial.vistoria.application.command.RegistrarEvidenciaCommand;
import br.com.vistoriapredial.vistoria.persistence.VistoriaRepository;
import br.com.vistoriapredial.vistoria.application.exception.InvalidEvidenceException;
import br.com.vistoriapredial.vistoria.application.exception.IncompleteInspectionException;
import br.com.vistoriapredial.vistoria.application.exception.EvidenceAccessDeniedException;
import br.com.vistoriapredial.vistoria.application.exception.EvidenceNotFoundException;
import br.com.vistoriapredial.vistoria.application.exception.StaleInspectionException;
import br.com.vistoriapredial.vistoria.application.exception.VistoriaAccessDeniedException;
import br.com.vistoriapredial.vistoria.application.exception.RelatorioFinalizadoException;
import br.com.vistoriapredial.vistoria.application.exception.AnaliseEmAndamentoException;
import br.com.vistoriapredial.vistoria.application.exception.VistoriaNotFoundException;
import br.com.vistoriapredial.vistoria.application.exception.DataVistoriaInvalidaException;
import br.com.vistoriapredial.vistoria.persistence.VistoriaLegadoRepository;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoria;
import br.com.vistoriapredial.vistoria.application.analysis.ConsolidadorAchados;
import br.com.vistoriapredial.vistoria.application.review.RevisarLoteCommand;
import java.util.Set;
import java.util.HashSet;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Locale;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import br.com.vistoriapredial.vistoria.application.analysis.VistoriaSubmetidaEvent;
import br.com.vistoriapredial.vistoria.application.analysis.ImagemAnaliseService;
import br.com.vistoriapredial.vistoria.application.analysis.ImagemEnviadaEvent;
import br.com.vistoriapredial.vistoria.application.exception.AnaliseNaoReprocessavelException;
import br.com.vistoriapredial.vistoria.application.analysis.PreLaudoParser;
import br.com.vistoriapredial.vistoria.application.exception.InvalidReviewException;
import br.com.vistoriapredial.vistoria.application.exception.RelatorioNaoFormalizadoException;
import br.com.vistoriapredial.vistoria.application.exception.IncompleteReviewException;
import br.com.vistoriapredial.vistoria.application.review.DecisaoRevisao;
import br.com.vistoriapredial.vistoria.application.review.RevisaoAchado;
import br.com.vistoriapredial.vistoria.application.review.RevisaoAchadoStore;
import br.com.vistoriapredial.vistoria.application.review.RevisarAchadoCommand;
import br.com.vistoriapredial.vistoria.application.report.RelatorioPdfService;
import br.com.vistoriapredial.storage.StorageException;
import java.io.IOException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.time.Clock;
import java.time.Instant;
import java.util.stream.IntStream;

@Service
public class VistoriaService {

    private static final Logger LOGGER = LoggerFactory.getLogger(VistoriaService.class);
    public static final int MAX_FOTOS_POR_AMBIENTE = 30;
    public static final int MAX_FOTOS_POR_VISTORIA = 120;

    private final VistoriaRepository vistoriaRepository;
    private final StorageService storageService;
    private final EvidenceFileValidator evidenceFileValidator;
    private final ApplicationEventPublisher eventPublisher;
    private final PreLaudoParser preLaudoParser;
    private final RevisaoAchadoStore reviewStore;
    private final Clock clock;
    private final RelatorioPdfService relatorioPdfService;
    private final ImagemAnaliseService imagemAnaliseService;
    private final VistoriaLegadoRepository vistoriaLegadoRepository;
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private PlatformTransactionManager transactionManager;
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private br.com.vistoriapredial.vistoria.persistence.ComplementoFotograficoRepository complementoRepository;

    public VistoriaService(
            VistoriaRepository vistoriaRepository,
            StorageService storageService,
            EvidenceFileValidator evidenceFileValidator,
            ApplicationEventPublisher eventPublisher,
            PreLaudoParser preLaudoParser,
            RevisaoAchadoStore reviewStore,
            Clock clock,
            RelatorioPdfService relatorioPdfService,
            ImagemAnaliseService imagemAnaliseService) {
        this(vistoriaRepository, storageService, evidenceFileValidator, eventPublisher,
                preLaudoParser, reviewStore, clock, relatorioPdfService, imagemAnaliseService, null);
    }

    @org.springframework.beans.factory.annotation.Autowired
    public VistoriaService(
            VistoriaRepository vistoriaRepository,
            StorageService storageService,
            EvidenceFileValidator evidenceFileValidator,
            ApplicationEventPublisher eventPublisher,
            PreLaudoParser preLaudoParser,
            RevisaoAchadoStore reviewStore,
            Clock clock,
            RelatorioPdfService relatorioPdfService,
            ImagemAnaliseService imagemAnaliseService,
            @org.springframework.beans.factory.annotation.Autowired(required = false) VistoriaLegadoRepository vistoriaLegadoRepository) {
        this.vistoriaRepository = vistoriaRepository;
        this.storageService = storageService;
        this.evidenceFileValidator = evidenceFileValidator;
        this.eventPublisher = eventPublisher;
        this.preLaudoParser = preLaudoParser;
        this.reviewStore = reviewStore;
        this.clock = clock;
        this.relatorioPdfService = relatorioPdfService;
        this.imagemAnaliseService = imagemAnaliseService;
        this.vistoriaLegadoRepository = vistoriaLegadoRepository;
    }

    // Fluxo Cliente

    @Transactional
    public Vistoria criarVistoria(Usuario cliente, CriarVistoriaCommand command) {
        if (cliente.getPerfil() != PerfilEnum.ROLE_CLIENTE) {
            throw new IllegalArgumentException("Somente clientes podem criar vistorias");
        }
        if (command.dataVistoria() != null) {
            validarDataVistoria(command.dataVistoria());
        }
        Vistoria vistoria = new Vistoria();
        vistoria.setCliente(cliente);
        vistoria.setStatus(VistoriaStatus.EM_RASCUNHO);
        vistoria.alterarEndereco(command.endereco());
        vistoria.definirDataVistoria(command.dataVistoria());
        vistoria.setDataCriacao(LocalDateTime.now(clock));
        vistoria.configurarRoteiro(
                command.tipoImovel(),
                IntStream.range(0, command.ambientes().size())
                        .mapToObj(indice -> AmbienteVistoria.criar(
                                command.ambientes().get(indice).tipo(),
                                command.ambientes().get(indice).nome(),
                                indice))
                        .toList());
        return vistoriaRepository.save(vistoria);
    }

    @Transactional
    public Vistoria atualizarRoteiro(
            Long vistoriaId,
            Usuario cliente,
            AtualizarRoteiroCommand command) {
        Vistoria vistoria = buscarPorIdEValidarCliente(vistoriaId, cliente);
        if (!Objects.equals(vistoria.getVersion(), command.version())) {
            throw new StaleInspectionException();
        }
        vistoria.atualizarRoteiro(
                command.tipoImovel(),
                command.ambientes().stream().map(item -> item.toDomain()).toList());
        return salvarComControleConcorrencia(vistoria);
    }

    @Transactional
    public Vistoria alterarDados(
            Long vistoriaId,
            Usuario cliente,
            Long version,
            String endereco,
            LocalDateTime dataVistoria) {
        Vistoria vistoria = buscarPorIdEValidarCliente(vistoriaId, cliente);
        if (!Objects.equals(vistoria.getVersion(), version)) {
            throw new StaleInspectionException();
        }
        if (dataVistoria != null) {
            validarDataVistoria(dataVistoria);
        }
        vistoria.alterarEndereco(endereco);
        vistoria.definirDataVistoria(dataVistoria);
        return salvarComControleConcorrencia(vistoria);
    }

    @Transactional
    public Vistoria alterarDados(
            Long vistoriaId,
            Usuario cliente,
            Long version,
            String endereco) {
        return alterarDados(vistoriaId, cliente, version, endereco, null);
    }

    private void validarDataVistoria(LocalDateTime dataVistoria) {
        LocalDateTime agora = LocalDateTime.now(clock);
        LocalDateTime limitePassado = agora.minusDays(365);
        LocalDateTime limiteFuturo = agora.plusDays(730);
        if (dataVistoria.isBefore(limitePassado) || dataVistoria.isAfter(limiteFuturo)) {
            throw new DataVistoriaInvalidaException(
                    "A data da vistoria deve estar entre um ano atrás e dois anos à frente.");
        }
    }

    @Transactional(readOnly = true)
    public Page<Vistoria> listarVistoriasCliente(Usuario cliente, Pageable pageable) {
        if (cliente.getPerfil() != PerfilEnum.ROLE_CLIENTE) {
            throw new IllegalArgumentException("Somente clientes podem listar suas vistorias");
        }
        return comImagensCarregadas(vistoriaRepository.findByCliente(cliente, pageable));
    }

    @Transactional(readOnly = true)
    public Page<Vistoria> listarVistoriasClientePorStatus(
            Usuario cliente,
            VistoriaStatus status,
            Pageable pageable) {
        if (cliente.getPerfil() != PerfilEnum.ROLE_CLIENTE) {
            throw new IllegalArgumentException("Somente clientes podem listar suas vistorias");
        }
        return comImagensCarregadas(
                vistoriaRepository.findByClienteAndStatus(cliente, status, pageable));
    }

    /** Grupo calculado no servidor com um único "agora" por consulta. */
    @Transactional(readOnly = true)
    public Page<Vistoria> listarVistoriasClientePorGrupo(Usuario cliente, GrupoListagem grupo, Pageable pageable) {
        if (cliente.getPerfil() != PerfilEnum.ROLE_CLIENTE) {
            throw new IllegalArgumentException("Somente clientes podem listar suas vistorias");
        }
        LocalDateTime agora = LocalDateTime.now(clock);
        return comImagensCarregadas(switch (grupo) {
            case AGENDADA -> vistoriaRepository.findAgendadasDoCliente(
                    cliente, VistoriaStatus.EM_RASCUNHO, agora, pageable);
            case ANDAMENTO -> vistoriaRepository.findEmAndamentoDoCliente(
                    cliente, VistoriaStatus.RELATORIO_DISPONIVEL, VistoriaStatus.EM_RASCUNHO, agora, pageable);
        });
    }

    @Transactional(readOnly = true)
    public Page<Vistoria> listarVistoriasClienteAtivas(
            Usuario cliente,
            Pageable pageable) {
        if (cliente.getPerfil() != PerfilEnum.ROLE_CLIENTE) {
            throw new IllegalArgumentException("Somente clientes podem listar suas vistorias");
        }
        return comImagensCarregadas(
                vistoriaRepository.findByClienteAndStatusNot(
                        cliente, VistoriaStatus.RELATORIO_DISPONIVEL, pageable));
    }

    @Transactional
    public Vistoria uploadImagem(
            Long vistoriaId,
            Usuario cliente,
            RegistrarEvidenciaCommand command,
            MultipartFile file) {
        Vistoria vistoria = buscarPorIdEValidarCliente(vistoriaId, cliente);
        
        if (vistoria.getStatus() != VistoriaStatus.EM_RASCUNHO) {
            throw new StaleInspectionException();
        }

        AmbienteVistoria ambiente = validarAmbiente(vistoria, command);
        validarCotasDeUpload(vistoria, ambiente);
        CategoriaEvidencia categoria = validarCategoria(command);
        ElementoInspecao elementoAlvo = validarElementoAlvo(command, ambiente);

        ValidatedEvidence validated = evidenceFileValidator.validate(file);
        String fileName = vistoriaId + "_" + UUID.randomUUID() + validated.extension();
        String storedPath = storageService.store(file, fileName);
        
        ImagemVistoria img = new ImagemVistoria(
                vistoria,
                ambiente,
                categoria,
                storedPath,
                LocalDateTime.now(clock));
        img.setElementoAlvo(elementoAlvo);
        
        vistoria.getImagens().add(img);
        try {
            Vistoria saved = vistoriaRepository.saveAndFlush(vistoria);
            // vistoria já existe (id não nulo), então save()/saveAndFlush() faz
            // merge() em vez de persist() — "saved" é um grafo gerenciado
            // separado do "vistoria"/"img" que construímos acima, e é nele (não
            // em "img") que o id gerado da nova imagem realmente aparece.
            Long novaImagemId = saved.getImagens().stream()
                    .filter(imagem -> storedPath.equals(imagem.getUrl()))
                    .findFirst()
                    .map(ImagemVistoria::getId)
                    .orElse(null);
            // Dispara a análise desta foto assim que ela existe, aproveitando o
            // tempo que a pessoa gasta fotografando os outros ambientes — veja
            // docs/architecture/analise-incremental-por-ambiente.md.
            eventPublisher.publishEvent(new ImagemEnviadaEvent(novaImagemId));
            compensarArquivoSeTransacaoNaoConcluir(storedPath, vistoriaId);
            inicializarElementosDispensados(saved);
            return saved;
        } catch (RuntimeException persistenceFailure) {
            vistoria.getImagens().remove(img);
            try {
                storageService.delete(storedPath);
            } catch (RuntimeException cleanupFailure) {
                persistenceFailure.addSuppressed(cleanupFailure);
            }
            if (persistenceFailure instanceof OptimisticLockingFailureException) {
                throw new StaleInspectionException();
            }
            throw persistenceFailure;
        }
    }

    void validarCotasDeUpload(Vistoria vistoria, AmbienteVistoria ambiente) {
        if (vistoria.getImagens().size() >= MAX_FOTOS_POR_VISTORIA) {
            throw new br.com.vistoriapredial.vistoria.application.exception.QuotaFotosExcedidaException(
                    "Esta vistoria já atingiu o limite máximo de " + MAX_FOTOS_POR_VISTORIA + " fotos.");
        }
        long fotosNoAmbiente = vistoria.getImagens().stream()
                .filter(img -> img.getAmbiente() != null && img.getAmbiente().getId().equals(ambiente.getId()))
                .count();
        if (fotosNoAmbiente >= MAX_FOTOS_POR_AMBIENTE) {
            throw new br.com.vistoriapredial.vistoria.application.exception.QuotaFotosExcedidaException(
                    "O ambiente '" + ambiente.getNome() + "' já atingiu o limite máximo de " + MAX_FOTOS_POR_AMBIENTE + " fotos.");
        }
    }

    /** Remove uma foto ainda na captura; o arquivo só é apagado depois do commit, para um rollback não perder a foto. */
    @Transactional
    public void removerImagem(Long vistoriaId, Long imagemId, Usuario cliente) {
        Vistoria vistoria = buscarPorIdEValidarCliente(vistoriaId, cliente);
        if (vistoria.getStatus() != VistoriaStatus.EM_RASCUNHO) {
            throw new StaleInspectionException();
        }
        ImagemVistoria imagem = vistoria.getImagens().stream()
                .filter(item -> item.getId().equals(imagemId))
                .findFirst()
                .orElseThrow(EvidenceNotFoundException::new);
        if (complementoRepository != null
                && complementoRepository.existsByImagemOrigemIdOrImagemDetalheId(imagemId, imagemId)) {
            throw new br.com.vistoriapredial.vistoria.application.exception.ComplementoConflictException(
                    "Esta foto faz parte de um esclarecimento por foto e não pode ser removida isoladamente.");
        }
        String storedPath = imagem.getUrl();
        vistoria.getImagens().remove(imagem);
        vistoria.setRevisaoUsuario(reviewStore.removerDaImagem(vistoria.getRevisaoUsuario(), imagemId));
        vistoriaRepository.saveAndFlush(vistoria);
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    try {
                        storageService.delete(storedPath);
                    } catch (RuntimeException cleanupFailure) {
                        LOGGER.error("Falha ao apagar o arquivo da foto removida da vistoria {}.", vistoriaId, cleanupFailure);
                    }
                }
            });
        } else {
            storageService.delete(storedPath);
        }
    }

    /** Exclui uma vistoria, suas fotos, o PDF formalizado e registros legados. Bloqueia apenas em AGUARDANDO_IA. */
    @Transactional
    public void excluirVistoria(Long vistoriaId, Usuario cliente) {
        Vistoria vistoria = buscarPorIdEValidarCliente(vistoriaId, cliente);
        if (vistoria.getStatus() == VistoriaStatus.AGUARDANDO_IA) {
            throw new AnaliseEmAndamentoException("Aguarde a análise terminar para excluir a vistoria.");
        }

        List<String> arquivosParaExcluir = new ArrayList<>();
        if (vistoria.getImagens() != null) {
            for (ImagemVistoria img : vistoria.getImagens()) {
                if (img.getUrl() != null && !img.getUrl().isBlank()) {
                    arquivosParaExcluir.add(img.getUrl());
                }
            }
        }
        if (vistoria.getRelatorioPdfPath() != null && !vistoria.getRelatorioPdfPath().isBlank()) {
            arquivosParaExcluir.add(vistoria.getRelatorioPdfPath());
        }

        if (vistoriaLegadoRepository != null) {
            vistoriaLegadoRepository.excluirPorVistoriaId(vistoriaId);
        }
        excluirComplementos(vistoriaId);
        vistoriaRepository.delete(vistoria);

        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    for (String arquivo : arquivosParaExcluir) {
                        try {
                            storageService.delete(arquivo);
                        } catch (RuntimeException cleanupFailure) {
                            LOGGER.error("Falha ao apagar o arquivo {} da vistoria {}.", arquivo, vistoriaId, cleanupFailure);
                        }
                    }
                }
            });
        } else {
            for (String arquivo : arquivosParaExcluir) {
                try {
                    storageService.delete(arquivo);
                } catch (RuntimeException cleanupFailure) {
                    LOGGER.error("Falha ao apagar o arquivo {} da vistoria {}.", arquivo, vistoriaId, cleanupFailure);
                }
            }
        }
    }

    /** Esclarecimento que falhou precisa de retry ou dispensa explícita; em andamento apenas aguarda. */
    private void exigirEsclarecimentosTratados(Long vistoriaId) {
        if (complementoRepository == null) {
            return;
        }
        boolean falhaPendente = complementoRepository.findByVistoriaIdOrderByDataCriacaoAscIdAsc(vistoriaId).stream()
                .anyMatch(c -> c.getStatus() == StatusAnaliseImagem.FALHOU && c.getDispensadoEm() == null);
        if (falhaPendente) {
            throw new br.com.vistoriapredial.vistoria.application.exception.ComplementoConflictException(
                    "Um esclarecimento por foto falhou. Tente novamente ou continue sem ele antes de enviar a vistoria.");
        }
    }

    /** Os complementos referenciam as fotos por FK; saem antes da vistoria e de suas imagens. */
    private void excluirComplementos(Long vistoriaId) {
        if (complementoRepository == null) {
            return;
        }
        complementoRepository.deleteAll(complementoRepository.findByVistoriaIdOrderByDataCriacaoAscIdAsc(vistoriaId));
        complementoRepository.flush();
    }

    void compensarArquivoSeTransacaoNaoConcluir(String storedPath, Long vistoriaId) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            return;
        }
        // O flush não garante commit: a transação externa ainda pode falhar.
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status != STATUS_COMMITTED) {
                    try {
                        storageService.delete(storedPath);
                    } catch (RuntimeException cleanupFailure) {
                        LOGGER.error("Falha ao compensar arquivo após rollback da vistoria {}.",
                                vistoriaId, cleanupFailure);
                    }
                }
            }
        });
    }

    private AmbienteVistoria validarAmbiente(
            Vistoria vistoria,
            RegistrarEvidenciaCommand command) {
        if (command == null || command.ambienteId() == null || command.ambienteId() <= 0) {
            throw new InvalidEvidenceException("Informe um ambiente válido para a evidência.");
        }
        return vistoria.getAmbientes().stream()
                .filter(ambiente -> Objects.equals(ambiente.getId(), command.ambienteId()))
                .findFirst()
                .orElseThrow(() -> new InvalidEvidenceException(
                        "O ambiente informado não pertence a esta vistoria."));
    }

    private CategoriaEvidencia validarCategoria(RegistrarEvidenciaCommand command) {
        String categoria = command == null ? null : command.categoria();
        if (categoria == null || categoria.isBlank()) {
            throw new InvalidEvidenceException("Informe a categoria da evidência.");
        }
        try {
            return CategoriaEvidencia.valueOf(categoria.strip().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException exception) {
            throw new InvalidEvidenceException(
                    "A categoria da evidência deve ser VISAO_GERAL ou DETALHE.");
        }
    }

    private ElementoInspecao validarElementoAlvo(
            RegistrarEvidenciaCommand command,
            AmbienteVistoria ambiente) {
        String valor = command == null ? null : command.elementoAlvo();
        if (valor == null || valor.isBlank()) {
            return null;
        }
        try {
            ElementoInspecao elemento = ElementoInspecao.valueOf(valor.strip().toUpperCase(Locale.ROOT));
            if (ElementoInspecao.elementosPara(ambiente.getTipo()).contains(elemento)) {
                return elemento;
            }
        } catch (IllegalArgumentException ignored) {
            // A mesma resposta cobre código inexistente e elemento fora do catálogo do ambiente.
        }
        throw new InvalidEvidenceException("O item informado não faz parte do checklist deste ambiente.");
    }

    @Transactional
    public Vistoria dispensarElementos(
            Long vistoriaId,
            Long ambienteId,
            Usuario cliente,
            List<String> codigos) {
        Vistoria vistoria = buscarPorIdEValidarClienteSemRevelar(vistoriaId, cliente);
        if (vistoria.getStatus() != VistoriaStatus.EM_RASCUNHO) {
            throw new StaleInspectionException();
        }
        AmbienteVistoria ambiente = vistoria.getAmbientes().stream()
                .filter(item -> Objects.equals(item.getId(), ambienteId))
                .findFirst()
                .orElseThrow(VistoriaNotFoundException::new);
        ambiente.substituirElementosDispensados(validarElementosDispensados(codigos, ambiente));
        return salvarComControleConcorrencia(vistoria);
    }

    private Set<ElementoInspecao> validarElementosDispensados(
            List<String> codigos,
            AmbienteVistoria ambiente) {
        if (codigos == null) {
            throw new InvalidEvidenceException("Informe a lista de itens dispensados.");
        }
        Set<ElementoInspecao> elementos = new HashSet<>();
        for (String codigo : codigos) {
            try {
                ElementoInspecao elemento = ElementoInspecao.valueOf(codigo.strip().toUpperCase(Locale.ROOT));
                if (ElementoInspecao.elementosPara(ambiente.getTipo()).contains(elemento)) {
                    elementos.add(elemento);
                    continue;
                }
            } catch (IllegalArgumentException | NullPointerException ignored) {
                // O mesmo Problem Details cobre código inexistente, vazio e item fora do catálogo.
            }
            throw new InvalidEvidenceException("O item informado não faz parte do checklist deste ambiente.");
        }
        return elementos;
    }

    @Transactional
    public Vistoria submeterVistoria(Long vistoriaId, Usuario cliente, boolean permitirParcial) {
        Vistoria vistoria = buscarPorIdEValidarCliente(vistoriaId, cliente);
        if (vistoria.getStatus() == VistoriaStatus.AGUARDANDO_IA) {
            return vistoria;
        }
        if (vistoria.getStatus() != VistoriaStatus.EM_RASCUNHO
                && vistoria.getStatus() != VistoriaStatus.FALHA_IA) {
            throw new StaleInspectionException();
        }
        if (vistoria.getImagens().isEmpty()) {
            throw new InvalidEvidenceException(
                    "Adicione ao menos uma evidência antes de enviar a vistoria.");
        }
        exigirEsclarecimentosTratados(vistoriaId);
        if (!permitirParcial) {
            List<String> ambientesAusentes = vistoria.ambientesSemVisaoGeral();
            if (!ambientesAusentes.isEmpty()) {
                throw new IncompleteInspectionException(ambientesAusentes);
            }
        }
        vistoria.iniciarAnalise();
        Vistoria saved = salvarComControleConcorrencia(vistoria);
        eventPublisher.publishEvent(new VistoriaSubmetidaEvent(saved.getId()));
        return saved;
    }

    @Transactional
    public Vistoria revisarAchado(
            Long vistoriaId,
            Usuario cliente,
            RevisarAchadoCommand command) {
        Vistoria vistoria = buscarPorIdEValidarCliente(vistoriaId, cliente);
        if (vistoria.getStatus() == VistoriaStatus.RELATORIO_DISPONIVEL) {
            throw new RelatorioFinalizadoException(
                    "Este relatório já foi formalizado e não pode mais ser alterado.");
        }
        if (vistoria.getStatus() != VistoriaStatus.REVISAO_PENDENTE) {
            throw new StaleInspectionException();
        }
        RevisarAchadoCommand normalized = validateReview(command);
        preLaudoParser.requireFinding(
                vistoria, normalized.imagemId(), normalized.indiceAchado());
        exigirComparacaoAtual(vistoria, normalized.complementoId(),
                List.of(new ConsolidadorAchados.MembroApontamento(normalized.imagemId(), normalized.indiceAchado())));
        RevisaoAchado review = new RevisaoAchado(
                normalized.imagemId(),
                normalized.indiceAchado(),
                normalized.decisao(),
                normalized.contexto(),
                normalized.tipoCorrigido(),
                Instant.now(clock),
                normalized.complementoId());
        vistoria.setRevisaoUsuario(reviewStore.upsert(vistoria.getRevisaoUsuario(), review));
        return salvarComControleConcorrencia(vistoria);
    }

    @Transactional
    public Vistoria revisarLote(
            Long vistoriaId,
            Usuario cliente,
            RevisarLoteCommand command) {
        Vistoria vistoria = buscarPorIdEValidarCliente(vistoriaId, cliente);
        if (vistoria.getStatus() == VistoriaStatus.RELATORIO_DISPONIVEL) {
            throw new RelatorioFinalizadoException(
                    "Este relatório já foi formalizado e não pode mais ser alterado.");
        }
        if (vistoria.getStatus() != VistoriaStatus.REVISAO_PENDENTE) {
            throw new StaleInspectionException();
        }
        if (command == null || command.membros() == null || command.membros().isEmpty() || command.membros().size() > 50) {
            throw new InvalidReviewException("O lote deve conter entre 1 e 50 membros.");
        }
        Set<String> chaves = new HashSet<>();
        for (RevisarLoteCommand.MembroCommand m : command.membros()) {
            if (m == null || m.imagemId() == null || m.imagemId() <= 0 || m.indiceAchado() == null || m.indiceAchado() < 0) {
                throw new InvalidReviewException("A referência e o índice de cada membro são obrigatórios.");
            }
            String chave = m.imagemId() + ":" + m.indiceAchado();
            if (!chaves.add(chave)) {
                throw new InvalidReviewException("O lote não pode conter membros duplicados.");
            }
        }
        if (command.decisao() == null) {
            throw new InvalidReviewException("A decisão é obrigatória.");
        }
        String context = trimToNull(command.contexto());
        switch (command.decisao()) {
            case CONCORDO -> context = validateOptionalContext(context);
            case CONTESTO -> validateRequiredContext(
                    context, "A contestação deve ter entre 1 e 1000 caracteres.");
            case CONTEXTO_ADICIONAL -> validateRequiredContext(
                    context, "O contexto adicional deve ter entre 1 e 1000 caracteres.");
            default -> throw new InvalidReviewException(
                    "Use uma manifestação de concordância, contestação ou contexto adicional.");
        }
        for (RevisarLoteCommand.MembroCommand m : command.membros()) {
            preLaudoParser.requireFinding(vistoria, m.imagemId(), m.indiceAchado());
        }
        exigirComparacaoAtual(vistoria, command.complementoId(), command.membros().stream()
                .map(m -> new ConsolidadorAchados.MembroApontamento(m.imagemId(), m.indiceAchado()))
                .toList());
        String revisaoUsuario = vistoria.getRevisaoUsuario();
        Instant agora = Instant.now(clock);
        for (RevisarLoteCommand.MembroCommand m : command.membros()) {
            RevisaoAchado review = new RevisaoAchado(
                    m.imagemId(),
                    m.indiceAchado(),
                    command.decisao(),
                    context,
                    command.tipoCorrigido(),
                    agora,
                    command.complementoId());
            revisaoUsuario = reviewStore.upsert(revisaoUsuario, review);
        }
        vistoria.setRevisaoUsuario(revisaoUsuario);
        return salvarComControleConcorrencia(vistoria);
    }

    @Transactional
    public Vistoria concluirRelatorio(Long vistoriaId, Usuario cliente) {
        Vistoria vistoria = buscarPorIdEValidarCliente(vistoriaId, cliente);
        if (vistoria.getStatus() == VistoriaStatus.RELATORIO_DISPONIVEL) {
            return vistoria;
        }
        if (vistoria.getStatus() != VistoriaStatus.REVISAO_PENDENTE) {
            throw new StaleInspectionException();
        }
        exigirSemEsclarecimentoPendente(vistoriaId);
        if (existeApontamentoSemManifestacao(vistoria)) {
            throw new IncompleteReviewException();
        }
        // TIMESTAMP usa microssegundos nos schemas H2/Oracle; a primeira
        // resposta deve ter o mesmo instante que a leitura após o commit.
        vistoria.disponibilizarRelatorio(LocalDateTime.now(clock).truncatedTo(java.time.temporal.ChronoUnit.MICROS));
        if (vistoria.getRelatorioPdfPath() == null) {
            byte[] pdfBytes = relatorioPdfService.gerar(vistoria);
            String sha256 = calcularSha256(pdfBytes);
            String sha8 = sha256.substring(0, 8);
            String fileName = "relatorios/vistoria-" + vistoria.getId() + "-" + sha8 + ".pdf";
            String storedPath = storageService.storeBytes(pdfBytes, fileName);
            compensarArquivoSeTransacaoNaoConcluir(storedPath, vistoria.getId());
            vistoria.registrarRelatorioFormalizado(storedPath, sha256);
        }
        return salvarComControleConcorrencia(vistoria);
    }

    private String calcularSha256(byte[] bytes) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(bytes));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("Algoritmo SHA-256 indisponível", e);
        }
    }

    /**
     * Uma resposta que cita uma comparação só vale para a comparação atual do ponto: a
     * ultrapassada (ou inexistente) é recusada em vez de ser registrada como ciência.
     */
    private void exigirComparacaoAtual(
            Vistoria vistoria, UUID complementoId, List<ConsolidadorAchados.MembroApontamento> membros) {
        ConsolidadorAchados.Consolidacao consolidacao = consolidar(vistoria);
        for (ConsolidadorAchados.MembroApontamento membro : membros) {
            UUID comparacaoAtual = consolidacao == null ? null : consolidacao.apontamentos().stream()
                    .filter(ap -> ap.membros().contains(membro))
                    .map(ConsolidadorAchados.Apontamento::complementoAtualId)
                    .filter(java.util.Objects::nonNull)
                    .findFirst().orElse(null);
            if (!java.util.Objects.equals(complementoId, comparacaoAtual)) {
                throw new br.com.vistoriapredial.vistoria.application.exception.ComplementoConflictException(
                        "A resposta precisa considerar a comparação atual. Reabra o ponto e responda de novo.");
            }
        }
    }

    /** Formalizar com comparação em andamento ou falha sem tratamento geraria um relatório já defasado. */
    private void exigirSemEsclarecimentoPendente(Long vistoriaId) {
        if (complementoRepository == null) {
            return;
        }
        boolean pendente = complementoRepository.findByVistoriaIdOrderByDataCriacaoAscIdAsc(vistoriaId).stream()
                .anyMatch(c -> c.getStatus() == StatusAnaliseImagem.PENDENTE
                        || c.getStatus() == StatusAnaliseImagem.PROCESSANDO
                        || (c.getStatus() == StatusAnaliseImagem.FALHOU && c.getDispensadoEm() == null));
        if (pendente) {
            throw new br.com.vistoriapredial.vistoria.application.exception.ComplementoConflictException(
                    "Há um esclarecimento por foto em andamento ou com falha. Conclua-o ou continue sem ele antes de formalizar.");
        }
    }

    private ConsolidadorAchados.Consolidacao consolidar(Vistoria vistoria) {
        String raw = vistoria.getPreLaudoIa();
        if (raw == null || raw.isBlank()) {
            return null;
        }
        AnaliseVistoria analise = preLaudoParser.parse(vistoria, raw);
        List<ConsolidadorAchados.AmbienteInfo> ambientes = vistoria.getAmbientes().stream()
                .map(ConsolidadorAchados.AmbienteInfo::de)
                .toList();
        return new ConsolidadorAchados().consolidar(analise, ambientes, reviewStore.read(vistoria.getRevisaoUsuario()));
    }

    private boolean existeApontamentoSemManifestacao(Vistoria vistoria) {
        String raw = vistoria.getPreLaudoIa();
        if (raw == null || raw.isBlank()) {
            return false;
        }
        AnaliseVistoria analise = preLaudoParser.parse(vistoria, raw);
        List<RevisaoAchado> manifestacoes = reviewStore.read(vistoria.getRevisaoUsuario());
        List<br.com.vistoriapredial.vistoria.application.analysis.ConsolidadorAchados.AmbienteInfo> ambientes = vistoria.getAmbientes().stream()
                .map(br.com.vistoriapredial.vistoria.application.analysis.ConsolidadorAchados.AmbienteInfo::de)
                .toList();
        br.com.vistoriapredial.vistoria.application.analysis.ConsolidadorAchados.Consolidacao consolidacao =
                new br.com.vistoriapredial.vistoria.application.analysis.ConsolidadorAchados().consolidar(analise, ambientes, manifestacoes);
        return consolidacao.apontamentos().stream().anyMatch(ap -> !ap.respondido());
    }

    @Transactional
    public Vistoria reabrirParaNovasFotos(Long vistoriaId, Usuario cliente) {
        Vistoria vistoria = buscarPorIdEValidarCliente(vistoriaId, cliente);
        if (vistoria.getStatus() == VistoriaStatus.RELATORIO_DISPONIVEL) {
            throw new RelatorioFinalizadoException(
                    "Este relatório já foi formalizado e não pode mais ser alterado.");
        }
        if (vistoria.getStatus() != VistoriaStatus.REVISAO_PENDENTE
                && vistoria.getStatus() != VistoriaStatus.FALHA_IA) {
            throw new StaleInspectionException();
        }
        vistoria.reabrirParaNovasFotos();
        return salvarComControleConcorrencia(vistoria);
    }

    private RevisarAchadoCommand validateReview(RevisarAchadoCommand command) {
        if (command == null || command.imagemId() == null || command.imagemId() <= 0
                || command.indiceAchado() == null || command.indiceAchado() < 0
                || command.decisao() == null) {
            throw new InvalidReviewException("A referência e a decisão do achado são obrigatórias.");
        }
        String context = trimToNull(command.contexto());
        switch (command.decisao()) {
            case CONCORDO -> context = validateOptionalContext(context);
            case CONTESTO -> validateRequiredContext(
                    context, "A contestação deve ter entre 1 e 1000 caracteres.");
            case CONTEXTO_ADICIONAL -> validateRequiredContext(
                    context, "O contexto adicional deve ter entre 1 e 1000 caracteres.");
            default -> throw new InvalidReviewException(
                    "Use uma manifestação de concordância, contestação ou contexto adicional.");
        }
        return new RevisarAchadoCommand(
                command.imagemId(),
                command.indiceAchado(),
                command.decisao(),
                context,
                null,
                command.complementoId());
    }

    private String validateOptionalContext(String context) {
        if (context != null && context.length() > 1000) {
            throw new InvalidReviewException("O comentário deve ter no máximo 1000 caracteres.");
        }
        return context;
    }

    private void validateRequiredContext(String context, String message) {
        if (context == null || context.length() > 1000) {
            throw new InvalidReviewException(message);
        }
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    @Transactional(readOnly = true)
    public EvidenceContent buscarEvidencia(Long vistoriaId, Long imagemId, Usuario usuario) {
        Vistoria vistoria = vistoriaRepository.findById(vistoriaId)
                .orElseThrow(EvidenceNotFoundException::new);

        ImagemVistoria imagem = vistoria.getImagens().stream()
                .filter(item -> item.getId().equals(imagemId))
                .findFirst()
                .orElseThrow(EvidenceNotFoundException::new);

        autorizarLeitura(vistoria, usuario);
        StoredFile storedFile = storageService.load(imagem.getUrl());
        return new EvidenceContent(storedFile.resource(), storedFile.mediaType(), storedFile.length());
    }

    /**
     * Leitura pura do resultado de análise de uma imagem isolada, sem
     * disparar nem esperar nenhuma chamada à IA (ver
     * {@link ImagemAnaliseService#consultar}). Usada pela captura guiada
     * pra reagir ao que a IA já viu na visão geral antes da vistoria ser
     * submetida — nunca bloqueia a tela de upload.
     */
    @Transactional(readOnly = true)
    public ImagemAnaliseService.ResultadoImagemAnalise buscarAnaliseImagem(
            Long vistoriaId, Long imagemId, Usuario usuario) {
        Vistoria vistoria = vistoriaRepository.findById(vistoriaId)
                .orElseThrow(EvidenceNotFoundException::new);

        ImagemVistoria imagem = vistoria.getImagens().stream()
                .filter(item -> item.getId().equals(imagemId))
                .findFirst()
                .orElseThrow(EvidenceNotFoundException::new);

        autorizarLeitura(vistoria, usuario);
        return imagemAnaliseService.consultar(imagem.getId());
    }

    public record AnaliseAmbiente(Long imagemId, ImagemAnaliseService.ResultadoImagemAnalise analise) {}

    @Transactional(readOnly = true)
    public List<AnaliseAmbiente> buscarAnalisesAmbiente(Long vistoriaId, Long ambienteId, Usuario usuario) {
        Vistoria vistoria = vistoriaRepository.findById(vistoriaId)
                .orElseThrow(EvidenceNotFoundException::new);
        autorizarLeitura(vistoria, usuario);
        boolean ambienteExiste = vistoria.getAmbientes().stream()
                .anyMatch(ambiente -> ambiente.getId().equals(ambienteId));
        if (!ambienteExiste) {
            throw new EvidenceNotFoundException();
        }
        return vistoria.getImagens().stream()
                .filter(imagem -> imagem.getAmbiente() != null && ambienteId.equals(imagem.getAmbiente().getId()))
                .sorted(java.util.Comparator.comparing(ImagemVistoria::getId))
                .map(imagem -> new AnaliseAmbiente(imagem.getId(), imagemAnaliseService.consultar(imagem)))
                .toList();
    }

    /**
     * Nova tentativa de análise de uma foto que falhou, ainda na captura. Volta a foto para PENDENTE e dispara o
     * mesmo fluxo assíncrono do envio; a reivindicação atômica de {@link ImagemAnaliseService} evita chamada dupla.
     */
    @Transactional
    public ImagemAnaliseService.ResultadoImagemAnalise reanalisarImagem(Long vistoriaId, Long imagemId, Usuario cliente) {
        Vistoria vistoria = buscarPorIdEValidarCliente(vistoriaId, cliente);
        if (vistoria.getStatus() != VistoriaStatus.EM_RASCUNHO) {
            throw new StaleInspectionException();
        }
        ImagemVistoria imagem = vistoria.getImagens().stream()
                .filter(item -> item.getId().equals(imagemId))
                .findFirst()
                .orElseThrow(EvidenceNotFoundException::new);
        if (imagem.getStatusAnalise() != StatusAnaliseImagem.FALHOU) {
            throw new AnaliseNaoReprocessavelException();
        }
        imagem.registrarReanalise();
        vistoriaRepository.saveAndFlush(vistoria);
        eventPublisher.publishEvent(new ImagemEnviadaEvent(imagem.getId()));
        return new ImagemAnaliseService.ResultadoImagemAnalise(StatusAnaliseImagem.PENDENTE, null);
    }

    private void autorizarLeitura(Vistoria vistoria, Usuario usuario) {
        if (usuario.getPerfil() == PerfilEnum.ROLE_CLIENTE) {
            if (!vistoria.getCliente().getId().equals(usuario.getId())) {
                throw new EvidenceAccessDeniedException();
            }
            return;
        }

        throw new EvidenceAccessDeniedException();
    }

    private Vistoria buscarPorIdEValidarCliente(Long vistoriaId, Usuario cliente) {
        Vistoria vistoria = vistoriaRepository.findById(vistoriaId)
                .orElseThrow(VistoriaNotFoundException::new);

        if (!vistoria.getCliente().getId().equals(cliente.getId())) {
            throw new VistoriaAccessDeniedException();
        }
        inicializarElementosDispensados(vistoria);
        return vistoria;
    }

    private Vistoria buscarPorIdEValidarClienteSemRevelar(Long vistoriaId, Usuario cliente) {
        Vistoria vistoria = vistoriaRepository.findById(vistoriaId)
                .orElseThrow(VistoriaNotFoundException::new);
        if (!vistoria.getCliente().getId().equals(cliente.getId())) {
            throw new VistoriaNotFoundException();
        }
        inicializarElementosDispensados(vistoria);
        return vistoria;
    }

    @Transactional(readOnly = true)
    public Vistoria buscarVistoria(Long vistoriaId, Usuario usuario) {
        Vistoria vistoria = vistoriaRepository.findById(vistoriaId)
                .orElseThrow(VistoriaNotFoundException::new);
        autorizarAcessoAVistoria(vistoria, usuario);
        inicializarElementosDispensados(vistoria);
        vistoria.getImagens().forEach(img -> {
            if (img.getAmbiente() != null) {
                img.getAmbiente().getNome();
            }
        });
        return vistoria;
    }

    @Transactional(readOnly = true)
    public RelatorioPdfDownload gerarRelatorioPdf(Long vistoriaId, Usuario usuario) {
        Vistoria vistoria = buscarVistoria(vistoriaId, usuario);
        if (vistoria.getStatus() != VistoriaStatus.RELATORIO_DISPONIVEL) {
            throw new RelatorioNaoFormalizadoException();
        }
        if (vistoria.getRelatorioPdfPath() != null) {
            return carregarRelatorioPdfDoStorage(vistoria.getRelatorioPdfPath(), vistoria.getRelatorioPdfSha256());
        }
        byte[] pdfBytes = relatorioPdfService.gerar(vistoria);
        String sha256 = calcularSha256(pdfBytes);
        String sha8 = sha256.substring(0, 8);
        String fileName = "relatorios/vistoria-" + vistoria.getId() + "-" + sha8 + ".pdf";
        String storedPath = storageService.storeBytes(pdfBytes, fileName);
        try {
            return salvarPdfFormalizadoTransacional(vistoriaId, storedPath, sha256, pdfBytes);
        } catch (RuntimeException stale) {
            for (int i = 0; i < 10; i++) {
                try {
                    Thread.sleep(50);
                } catch (InterruptedException ie) {
                    Thread.currentThread().interrupt();
                    break;
                }
                Vistoria recarregada = buscarVistoriaAtualizadaEmNovaTransacao(vistoriaId);
                if (recarregada != null && recarregada.getRelatorioPdfPath() != null) {
                    return carregarRelatorioPdfDoStorage(recarregada.getRelatorioPdfPath(), recarregada.getRelatorioPdfSha256());
                }
            }
            throw stale;
        }
    }

    public RelatorioPdfDownload salvarPdfFormalizadoTransacional(Long vistoriaId, String storedPath, String sha256, byte[] pdfBytes) {
        if (transactionManager != null) {
            TransactionTemplate template = new TransactionTemplate(transactionManager);
            template.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
            return template.execute(status -> executarGravacaoPdfFormalizado(vistoriaId, storedPath, sha256, pdfBytes));
        }
        return executarGravacaoPdfFormalizado(vistoriaId, storedPath, sha256, pdfBytes);
    }

    private RelatorioPdfDownload executarGravacaoPdfFormalizado(Long vistoriaId, String storedPath, String sha256, byte[] pdfBytes) {
        Vistoria vistoria = vistoriaRepository.findById(vistoriaId)
                .orElseThrow(VistoriaNotFoundException::new);
        if (vistoria.getRelatorioPdfPath() != null) {
            return carregarRelatorioPdfDoStorage(vistoria.getRelatorioPdfPath(), vistoria.getRelatorioPdfSha256());
        }
        vistoria.registrarRelatorioFormalizado(storedPath, sha256);
        salvarComControleConcorrencia(vistoria);
        return new RelatorioPdfDownload(pdfBytes, sha256);
    }

    private Vistoria buscarVistoriaAtualizadaEmNovaTransacao(Long vistoriaId) {
        if (transactionManager != null) {
            TransactionTemplate template = new TransactionTemplate(transactionManager);
            template.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
            return template.execute(status -> vistoriaRepository.findById(vistoriaId).orElse(null));
        }
        return vistoriaRepository.findById(vistoriaId).orElse(null);
    }

    private RelatorioPdfDownload carregarRelatorioPdfDoStorage(String path, String sha256) {
        StoredFile file = storageService.load(path);
        try {
            byte[] conteudo = file.resource().getInputStream().readAllBytes();
            return new RelatorioPdfDownload(conteudo, sha256);
        } catch (IOException e) {
            throw new StorageException("Falha ao ler PDF formalizado", e);
        }
    }

    /**
     * Mesma regra de {@link #autorizarLeitura}, mas lançando as exceções de
     * vistoria (não de evidência): este método serve a leitura do recurso
     * inteiro (GET /vistorias/{id}), não o conteúdo de um arquivo.
     */
    private void autorizarAcessoAVistoria(Vistoria vistoria, Usuario usuario) {
        if (usuario.getPerfil() == PerfilEnum.ROLE_CLIENTE) {
            if (!vistoria.getCliente().getId().equals(usuario.getId())) {
                throw new VistoriaAccessDeniedException();
            }
            return;
        }

        throw new VistoriaAccessDeniedException();
    }

    /**
     * findByCliente/findByClienteAndStatus não trazem `imagens` junto (ver comentário em
     * VistoriaRepository) para não paginar em memória. Busca-se aqui, em uma
     * segunda consulta com IN, apenas as vistorias da página já resolvida —
     * uma consulta extra por página, não uma por vistoria.
     */
    private Page<Vistoria> comImagensCarregadas(Page<Vistoria> pagina) {
        List<Long> ids = pagina.getContent().stream().map(Vistoria::getId).toList();
        if (ids.isEmpty()) {
            return pagina;
        }
        Map<Long, Vistoria> porId = vistoriaRepository.findByIdIn(ids).stream()
                .collect(Collectors.toMap(Vistoria::getId, Function.identity()));
        vistoriaRepository.findWithAmbientesByIdIn(ids);
        List<Vistoria> comImagens = ids.stream().map(porId::get).toList();
        comImagens.forEach(this::inicializarElementosDispensados);
        return new PageImpl<>(comImagens, pagina.getPageable(), pagina.getTotalElements());
    }

    private void inicializarElementosDispensados(Vistoria vistoria) {
        vistoria.getAmbientes().forEach(ambiente -> ambiente.getElementosDispensados().size());
    }

    private Vistoria salvarComControleConcorrencia(Vistoria vistoria) {
        try {
            Vistoria salva = vistoriaRepository.saveAndFlush(vistoria);
            inicializarElementosDispensados(salva);
            return salva;
        } catch (OptimisticLockingFailureException exception) {
            throw new StaleInspectionException();
        }
    }
}
