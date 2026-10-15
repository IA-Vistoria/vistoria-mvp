package br.com.vistoriapredial.vistoria.application;

import br.com.vistoriapredial.storage.StorageService;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory.ObservacaoImagem;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoria;
import br.com.vistoriapredial.vistoria.application.analysis.ImagemEnviadaEvent;
import br.com.vistoriapredial.vistoria.application.analysis.PreLaudoParser;
import br.com.vistoriapredial.vistoria.application.analysis.ReferenciaAchado;
import br.com.vistoriapredial.vistoria.application.analysis.ReferenciaAchadoFactory;
import br.com.vistoriapredial.vistoria.application.command.RegistrarComplementoCommand;
import br.com.vistoriapredial.vistoria.application.exception.ComplementoConflictException;
import br.com.vistoriapredial.vistoria.application.exception.ComplementoNotFoundException;
import br.com.vistoriapredial.vistoria.application.exception.InvalidEvidenceException;
import br.com.vistoriapredial.vistoria.application.exception.RelatorioFinalizadoException;
import br.com.vistoriapredial.vistoria.application.exception.StaleInspectionException;
import br.com.vistoriapredial.vistoria.application.exception.VistoriaAccessDeniedException;
import br.com.vistoriapredial.vistoria.application.exception.VistoriaNotFoundException;
import br.com.vistoriapredial.vistoria.domain.AmbienteVistoria;
import br.com.vistoriapredial.vistoria.domain.CategoriaEvidencia;
import br.com.vistoriapredial.vistoria.domain.ElementoInspecao;
import br.com.vistoriapredial.vistoria.domain.ComplementoFotografico;
import br.com.vistoriapredial.vistoria.domain.ImagemVistoria;
import br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem;
import br.com.vistoriapredial.vistoria.domain.Vistoria;
import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import br.com.vistoriapredial.vistoria.persistence.ComplementoFotograficoRepository;
import br.com.vistoriapredial.vistoria.persistence.ImagemVistoriaRepository;
import br.com.vistoriapredial.vistoria.persistence.VistoriaRepository;
import br.com.vistoriapredial.vistoria.web.ComplementoResponseDto;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

/**
 * Foto complementar ligada a um achado de origem. Envio e leitura; a comparação em si é
 * feita depois, fora desta transação. Todas as regras de estado, dono e referência são
 * validadas antes de gravar arquivo ou disparar qualquer evento.
 */
@Service
public class ComplementoFotograficoService {

    private static final Logger LOGGER = LoggerFactory.getLogger(ComplementoFotograficoService.class);

    /** Resultado do envio: {@code criado=false} indica replay idempotente (HTTP 200). */
    public record EnvioComplemento(ComplementoResponseDto complemento, boolean criado) {
    }

    private final VistoriaRepository vistoriaRepository;
    private final ImagemVistoriaRepository imagemRepository;
    private final ComplementoFotograficoRepository complementoRepository;
    private final VistoriaService vistoriaService;
    private final StorageService storageService;
    private final EvidenceFileValidator evidenceFileValidator;
    private final ReferenciaAchadoFactory referencias;
    private final PreLaudoParser preLaudoParser;
    private final CapacidadesCapturaService capacidades;
    private final ApplicationEventPublisher eventPublisher;
    private final ObjectMapper mapper;
    private final Clock clock;

    public ComplementoFotograficoService(
            VistoriaRepository vistoriaRepository,
            ImagemVistoriaRepository imagemRepository,
            ComplementoFotograficoRepository complementoRepository,
            VistoriaService vistoriaService,
            StorageService storageService,
            EvidenceFileValidator evidenceFileValidator,
            ReferenciaAchadoFactory referencias,
            PreLaudoParser preLaudoParser,
            CapacidadesCapturaService capacidades,
            ApplicationEventPublisher eventPublisher,
            ObjectMapper mapper,
            Clock clock) {
        this.vistoriaRepository = vistoriaRepository;
        this.imagemRepository = imagemRepository;
        this.complementoRepository = complementoRepository;
        this.vistoriaService = vistoriaService;
        this.storageService = storageService;
        this.evidenceFileValidator = evidenceFileValidator;
        this.referencias = referencias;
        this.preLaudoParser = preLaudoParser;
        this.capacidades = capacidades;
        this.eventPublisher = eventPublisher;
        this.mapper = mapper;
        this.clock = clock;
    }

    @Transactional
    public EnvioComplemento enviar(
            Long vistoriaId, Usuario cliente, RegistrarComplementoCommand command, MultipartFile file) {
        validarComando(command);
        // O lock serializa a vistoria: duas solicitações para a mesma origem nunca passam juntas pelo pré-check.
        Vistoria vistoria = vistoriaRepository.findByIdParaAtualizacao(vistoriaId)
                .orElseThrow(VistoriaNotFoundException::new);
        exigirDono(vistoria, cliente);

        ReferenciaAchado origem = command.origem();
        String fingerprint = fingerprint(file, command);
        List<ComplementoFotografico> existentes =
                complementoRepository.findByVistoriaIdOrderByDataCriacaoAscIdAsc(vistoriaId);
        for (ComplementoFotografico existente : existentes) {
            if (existente.getSolicitacaoId().equals(command.solicitacaoId())) {
                if (!existente.getFingerprintUpload().equals(fingerprint)) {
                    throw new ComplementoConflictException(
                            "Esta solicitação já foi usada com outra foto. Tire a foto novamente para continuar.");
                }
                return new EnvioComplemento(paraDto(existente, vistoria), false);
            }
        }

        if (!capacidades.complementoFotografico()) {
            throw new ComplementoConflictException("O esclarecimento por foto não está disponível no momento.");
        }
        exigirEstadoPermitido(vistoria);
        if (!Objects.equals(vistoria.getVersion(), command.version())) {
            throw new StaleInspectionException();
        }

        ImagemVistoria imagemOrigem = vistoria.getImagens().stream()
                .filter(imagem -> Objects.equals(imagem.getId(), origem.imagemId()))
                .findFirst()
                .orElseThrow(() -> new InvalidEvidenceException("A foto de origem não pertence a esta vistoria."));
        AmbienteVistoria ambiente = vistoria.getAmbientes().stream()
                .filter(item -> Objects.equals(item.getId(), command.ambienteId()))
                .findFirst()
                .orElseThrow(() -> new InvalidEvidenceException("O ambiente informado não pertence a esta vistoria."));
        if (imagemOrigem.getAmbiente() == null || !Objects.equals(imagemOrigem.getAmbiente().getId(), ambiente.getId())) {
            throw new InvalidEvidenceException("O esclarecimento deve ser feito no mesmo ambiente da foto de origem.");
        }
        ObservacaoImagem observacaoOrigem = validarReferencia(origem, imagemOrigem);
        if (vistoria.getStatus() == VistoriaStatus.REVISAO_PENDENTE) {
            preLaudoParser.requireFinding(vistoria, origem.imagemId(), origem.indiceAchado());
        }
        boolean origemAtiva = existentes.stream().anyMatch(item ->
                item.getImagemOrigem().getId().equals(origem.imagemId())
                        && item.getIndiceAchado() == origem.indiceAchado()
                        && ativo(item));
        if (origemAtiva) {
            throw new ComplementoConflictException(
                    "Este ponto já tem um esclarecimento em andamento. Aguarde o resultado ou continue sem ele.");
        }

        vistoriaService.validarCotasDeUpload(vistoria, ambiente);
        ValidatedEvidence validada = evidenceFileValidator.validate(file);

        String origemSnapshot = snapshotOrigem(origem, observacaoOrigem);
        String manifestacoesAnteriores = vistoria.getRevisaoUsuario();
        UUID id = UUID.randomUUID();
        String nomeArquivo = vistoriaId + "_" + UUID.randomUUID() + validada.extension();
        String caminho = storageService.store(file, nomeArquivo);
        try {
            ImagemVistoria detalhe = new ImagemVistoria(
                    vistoria, ambiente, CategoriaEvidencia.DETALHE, caminho, LocalDateTime.now(clock));
            var achadoOrigem = observacaoOrigem.achados().get(origem.indiceAchado());
            ElementoInspecao alvo = ElementoInspecao.inferir(
                    achadoOrigem.elementCode(), achadoOrigem.area(), achadoOrigem.descricao());
            // A foto original pode ter sido pedida para outro item. O detalhe
            // pertence ao achado escolhido, não ao alvo anterior da câmera.
            if (alvo != ElementoInspecao.OUTRO && ElementoInspecao.elementosPara(ambiente.getTipo()).contains(alvo)) {
                detalhe.setElementoAlvo(alvo);
            }
            vistoria.getImagens().add(detalhe);
            if (vistoria.getStatus() == VistoriaStatus.REVISAO_PENDENTE) {
                // Mesmo commit da foto e do complemento; respostas e snapshot ficam guardados acima.
                vistoria.reabrirParaNovasFotos();
            }
            // merge devolve o grafo gerenciado: a foto nova só tem id nessa cópia (ver uploadImagem).
            Vistoria salva = vistoriaRepository.saveAndFlush(vistoria);
            ImagemVistoria detalheSalvo = salva.getImagens().stream()
                    .filter(imagem -> caminho.equals(imagem.getUrl()))
                    .findFirst()
                    .orElseThrow(() -> new IllegalStateException("A foto complementar não foi registrada."));
            ComplementoFotografico complemento = complementoRepository.saveAndFlush(new ComplementoFotografico(
                    id, command.solicitacaoId(), salva, ambiente, imagemOrigem, origem.indiceAchado(),
                    origem.analiseHash(), detalheSalvo, origemSnapshot, manifestacoesAnteriores, fingerprint,
                    LocalDateTime.now(clock)));
            vistoriaService.compensarArquivoSeTransacaoNaoConcluir(caminho, vistoriaId);
            eventPublisher.publishEvent(new ImagemEnviadaEvent(detalheSalvo.getId()));
            return new EnvioComplemento(paraDto(complemento, salva), true);
        } catch (RuntimeException falha) {
            removerArquivo(caminho, falha);
            if (falha instanceof OptimisticLockingFailureException) {
                throw new StaleInspectionException();
            }
            throw falha;
        }
    }

    @Transactional(readOnly = true)
    public List<ComplementoResponseDto> listar(Long vistoriaId, Usuario cliente) {
        Vistoria vistoria = carregarDoDono(vistoriaId, cliente);
        return complementoRepository.findByVistoriaIdOrderByDataCriacaoAscIdAsc(vistoriaId).stream()
                .map(complemento -> paraDto(complemento, null))
                .toList();
    }

    @Transactional(readOnly = true)
    public ComplementoResponseDto consultar(Long vistoriaId, UUID id, Usuario cliente) {
        carregarDoDono(vistoriaId, cliente);
        return complementoRepository.findByVistoriaIdOrderByDataCriacaoAscIdAsc(vistoriaId).stream()
                .filter(complemento -> complemento.getId().equals(id))
                .findFirst()
                .map(complemento -> paraDto(complemento, null))
                .orElseThrow(ComplementoNotFoundException::new);
    }

    /** Retry explícito de um esclarecimento que falhou; respeita o limite de três reanálises da foto. */
    @Transactional
    public ComplementoResponseDto reanalisar(Long vistoriaId, UUID id, Usuario cliente) {
        Vistoria vistoria = vistoriaRepository.findByIdParaAtualizacao(vistoriaId)
                .orElseThrow(VistoriaNotFoundException::new);
        exigirDono(vistoria, cliente);
        ComplementoFotografico complemento = daVistoria(vistoriaId, id);
        exigirRascunho(vistoria);
        if (!capacidades.complementoFotografico()) {
            throw new ComplementoConflictException("O esclarecimento por foto não está disponível no momento.");
        }
        if (complemento.getStatus() != StatusAnaliseImagem.FALHOU || complemento.getDispensadoEm() != null) {
            throw new ComplementoConflictException(
                    "Só é possível tentar de novo um esclarecimento que falhou e ainda não foi dispensado.");
        }
        ImagemVistoria detalhe = vistoria.getImagens().stream()
                .filter(imagem -> Objects.equals(imagem.getId(), complemento.getImagemDetalhe().getId()))
                .findFirst()
                .orElseThrow(ComplementoNotFoundException::new);
        detalhe.registrarReanalise(); // lança AnalysisRetryLimitException na quarta tentativa
        complemento.reenfileirar();
        imagemRepository.saveAndFlush(detalhe);
        complementoRepository.saveAndFlush(complemento);
        eventPublisher.publishEvent(new ImagemEnviadaEvent(detalhe.getId()));
        return paraDto(complemento, null);
    }

    /** Segue sem o esclarecimento após falha técnica: a foto fica e a limitação é registrada. */
    @Transactional
    public ComplementoResponseDto dispensar(Long vistoriaId, UUID id, Usuario cliente, Long version) {
        if (version == null) {
            throw new InvalidEvidenceException("Informe a versão da vistoria.");
        }
        Vistoria vistoria = vistoriaRepository.findByIdParaAtualizacao(vistoriaId)
                .orElseThrow(VistoriaNotFoundException::new);
        exigirDono(vistoria, cliente);
        ComplementoFotografico complemento = daVistoria(vistoriaId, id);
        if (complemento.getDispensadoEm() != null) {
            return paraDto(complemento, null);
        }
        exigirRascunho(vistoria);
        if (!Objects.equals(vistoria.getVersion(), version)) {
            throw new StaleInspectionException();
        }
        // lock da linha: ou o worker já concluiu/falhou, ou ainda processa e a dispensa é recusada
        ComplementoFotografico travado = complementoRepository.findByIdParaAtualizacao(id.toString())
                .orElseThrow(ComplementoNotFoundException::new);
        if (travado.getStatus() != StatusAnaliseImagem.FALHOU) {
            throw new ComplementoConflictException(
                    "Só é possível seguir sem o esclarecimento depois de uma falha, e nunca durante a análise.");
        }
        ImagemVistoria detalhe = vistoria.getImagens().stream()
                .filter(imagem -> Objects.equals(imagem.getId(), travado.getImagemDetalhe().getId()))
                .findFirst()
                .orElseThrow(ComplementoNotFoundException::new);
        travado.dispensar(LocalDateTime.now(clock));
        detalhe.registrarAnaliseIndividual(observacaoDispensada(detalhe));
        imagemRepository.saveAndFlush(detalhe);
        complementoRepository.saveAndFlush(travado);
        return paraDto(travado, null);
    }

    /** Observação insuficiente e controlada: a montagem final não inventa achado nem trata o ponto como esclarecido. */
    private String observacaoDispensada(ImagemVistoria detalhe) {
        try {
            return mapper.writeValueAsString(new ObservacaoImagem(
                    detalhe.getUrl(),
                    AnaliseVistoria.QualidadeEvidencia.INSUFICIENTE,
                    "Esclarecimento por foto dispensado após falha técnica.",
                    List.of("A comparação desta foto não foi concluída e a pessoa optou por seguir sem ela."),
                    null,
                    List.of()));
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Não foi possível registrar a dispensa do esclarecimento.", exception);
        }
    }

    private ComplementoFotografico daVistoria(Long vistoriaId, UUID id) {
        return complementoRepository.findByVistoriaIdOrderByDataCriacaoAscIdAsc(vistoriaId).stream()
                .filter(complemento -> complemento.getId().equals(id))
                .findFirst()
                .orElseThrow(ComplementoNotFoundException::new);
    }

    private void exigirRascunho(Vistoria vistoria) {
        if (vistoria.getStatus() == VistoriaStatus.RELATORIO_DISPONIVEL) {
            throw new RelatorioFinalizadoException("Este relatório já foi formalizado e não pode mais ser alterado.");
        }
        if (vistoria.getStatus() != VistoriaStatus.EM_RASCUNHO) {
            throw new StaleInspectionException();
        }
    }

    private Vistoria carregarDoDono(Long vistoriaId, Usuario cliente) {
        Vistoria vistoria = vistoriaRepository.findById(vistoriaId).orElseThrow(VistoriaNotFoundException::new);
        exigirDono(vistoria, cliente);
        return vistoria;
    }

    private void exigirDono(Vistoria vistoria, Usuario cliente) {
        if (!vistoria.getCliente().getId().equals(cliente.getId())) {
            throw new VistoriaAccessDeniedException();
        }
    }

    private void exigirEstadoPermitido(Vistoria vistoria) {
        switch (vistoria.getStatus()) {
            case EM_RASCUNHO, REVISAO_PENDENTE -> { }
            case RELATORIO_DISPONIVEL -> throw new RelatorioFinalizadoException(
                    "Este relatório já foi formalizado e não pode mais ser alterado.");
            default -> throw new StaleInspectionException();
        }
    }

    private void validarComando(RegistrarComplementoCommand command) {
        if (command == null || command.ambienteId() == null || command.ambienteId() <= 0
                || command.origem() == null || command.version() == null || command.solicitacaoId() == null) {
            throw new InvalidEvidenceException("Informe o ambiente, o ponto de origem e a versão da vistoria.");
        }
    }

    /** Hash divergente = a pessoa viu outra análise (409); imagem sem análise ou índice fora do intervalo = 422. */
    private ObservacaoImagem validarReferencia(ReferenciaAchado origem, ImagemVistoria imagem) {
        ObservacaoImagem observacao = observacaoConcluida(imagem);
        if (observacao == null || origem.indiceAchado() < 0 || origem.indiceAchado() >= observacao.achados().size()) {
            throw new InvalidEvidenceException("O ponto informado não existe na análise desta foto.");
        }
        if (!referencias.confere(origem, imagem)) {
            throw new ComplementoConflictException(
                    "A análise deste ponto mudou desde que você a viu. Abra o ponto novamente e tente de novo.");
        }
        return observacao;
    }

    private ObservacaoImagem observacaoConcluida(ImagemVistoria imagem) {
        if (imagem.getStatusAnalise() != StatusAnaliseImagem.CONCLUIDA
                || imagem.getAnaliseJson() == null || imagem.getAnaliseJson().isBlank()) {
            return null;
        }
        try {
            return mapper.readValue(imagem.getAnaliseJson(), ObservacaoImagem.class);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Resultado de análise da imagem corrompido.", exception);
        }
    }

    private String snapshotOrigem(ReferenciaAchado origem, ObservacaoImagem observacao) {
        try {
            return mapper.writeValueAsString(Map.of(
                    "referencia", origem,
                    "resumo", observacao.resumo() == null ? "" : observacao.resumo(),
                    "achado", observacao.achados().get(origem.indiceAchado())));
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Não foi possível registrar o ponto de origem.", exception);
        }
    }

    private boolean ativo(ComplementoFotografico complemento) {
        return switch (complemento.getStatus()) {
            case PENDENTE, PROCESSANDO -> true;
            case FALHOU -> complemento.getDispensadoEm() == null;
            case CONCLUIDA -> false;
        };
    }

    private String fingerprint(MultipartFile file, RegistrarComplementoCommand command) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            digest.update(file.getBytes());
            ReferenciaAchado origem = command.origem();
            digest.update(("\n" + command.ambienteId() + "\n" + origem.imagemId() + "\n" + origem.indiceAchado()
                    + "\n" + origem.analiseHash()).getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest.digest());
        } catch (IOException | NoSuchAlgorithmException exception) {
            throw new InvalidEvidenceException("Não foi possível ler a foto enviada.", exception);
        }
    }

    private ComplementoResponseDto paraDto(ComplementoFotografico complemento, Vistoria vistoria) {
        JsonNode resultado = null;
        if (complemento.getResultadoJson() != null && !complemento.getResultadoJson().isBlank()) {
            try {
                resultado = mapper.readTree(complemento.getResultadoJson());
            } catch (JsonProcessingException exception) {
                LOGGER.warn("Resultado do esclarecimento {} ilegível; devolvendo sem resultado.", complemento.getId());
            }
        }
        return vistoria == null
                ? ComplementoResponseDto.de(complemento, resultado)
                : ComplementoResponseDto.de(complemento, resultado, vistoria.getVersion(), vistoria.getStatus());
    }

    private void removerArquivo(String caminho, RuntimeException falha) {
        try {
            storageService.delete(caminho);
        } catch (RuntimeException limpeza) {
            falha.addSuppressed(limpeza);
        }
    }
}
