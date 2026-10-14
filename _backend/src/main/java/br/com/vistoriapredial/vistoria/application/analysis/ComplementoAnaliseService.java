package br.com.vistoriapredial.vistoria.application.analysis;

import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory.ObservacaoAchado;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory.ObservacaoImagem;
import br.com.vistoriapredial.vistoria.application.ia.ComparacaoEvidenciasIa;
import br.com.vistoriapredial.vistoria.application.ia.ResultadoComparacaoIa;
import br.com.vistoriapredial.vistoria.application.ia.SolicitacaoComparacaoIa;
import br.com.vistoriapredial.vistoria.domain.ComplementoFotografico;
import br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem;
import br.com.vistoriapredial.vistoria.persistence.ComplementoFotograficoRepository;
import br.com.vistoriapredial.vistoria.persistence.ImagemVistoriaRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Worker da comparação entre a foto original e o detalhe. Uma tentativa é dona de um
 * token: reivindica atomicamente PENDENTE -> PROCESSANDO, chama o provider fora de
 * qualquer transação e só grava se, sob lock da linha, o complemento ainda existir,
 * continuar PROCESSANDO e o token for o dela. Resposta obsoleta (reinício, retry,
 * exclusão) é descartada e nunca recria registro.
 *
 * <p>Não promete cobrança externa única: se o processo cair depois do envio ao provider
 * e antes de gravar, a requisição pode ter sido cobrada sem resposta persistida. A
 * garantia local é a reivindicação única por tentativa e o descarte da resposta velha.</p>
 *
 * <p>O status é espelhado na foto de detalhe (polling e montagem final existentes) por
 * escrita direta nos repositórios filhos, sem resalvar o agregado {@code Vistoria}.</p>
 */
@Service
public class ComplementoAnaliseService {

    private static final Logger LOGGER = LoggerFactory.getLogger(ComplementoAnaliseService.class);

    private final ComplementoFotograficoRepository complementoRepository;
    private final ImagemVistoriaRepository imagemRepository;
    private final ImagemAnaliseService imagemAnaliseService;
    private final ComparacaoEvidenciasIa comparador;
    private final ResultadoComparacaoValidator validator;
    private final ObjectMapper mapper;
    private final TransactionTemplate transactionTemplate;
    private final Clock clock;

    public ComplementoAnaliseService(
            ComplementoFotograficoRepository complementoRepository,
            ImagemVistoriaRepository imagemRepository,
            ImagemAnaliseService imagemAnaliseService,
            ComparacaoEvidenciasIa comparador,
            ResultadoComparacaoValidator validator,
            ObjectMapper mapper,
            TransactionTemplate transactionTemplate,
            Clock clock) {
        this.complementoRepository = complementoRepository;
        this.imagemRepository = imagemRepository;
        this.imagemAnaliseService = imagemAnaliseService;
        this.comparador = comparador;
        this.validator = validator;
        this.mapper = mapper;
        this.transactionTemplate = transactionTemplate;
        this.clock = clock;
    }

    /** Despacho vindo da análise de imagem: verdadeiro quando a foto é o detalhe de um complemento. */
    public boolean processarSeVinculada(Long imagemId) {
        Optional<ComplementoFotografico> vinculado = complementoRepository.findByImagemDetalheId(imagemId);
        vinculado.ifPresent(complemento -> processar(complemento.getId()));
        return vinculado.isPresent();
    }

    /** Recuperação de processo: PROCESSANDO interrompido volta à fila e é processado de novo. */
    public boolean recuperarEProcessarSeVinculada(Long imagemId) {
        Optional<ComplementoFotografico> vinculado = complementoRepository.findByImagemDetalheId(imagemId);
        if (vinculado.isEmpty()) {
            return false;
        }
        recuperarEProcessar(imagemId);
        return true;
    }

    public void recuperarEProcessar(Long imagemId) {
        complementoRepository.findByImagemDetalheId(imagemId).ifPresent(vinculado -> {
            transactionTemplate.executeWithoutResult(status -> complementoRepository
                    .findByIdParaAtualizacao(vinculado.getId().toString())
                    .filter(c -> c.getStatus() == StatusAnaliseImagem.PROCESSANDO)
                    .ifPresent(c -> {
                        c.recuperarInterrompido();
                        complementoRepository.saveAndFlush(c);
                        imagemRepository.findById(imagemId).ifPresent(imagem -> {
                            if (imagem.getStatusAnalise() == StatusAnaliseImagem.PROCESSANDO) {
                                imagem.recuperarAnaliseInterrompida();
                                imagemRepository.saveAndFlush(imagem);
                            }
                        });
                    }));
            processar(vinculado.getId());
        });
    }

    /** Processa uma vez por tentativa; eventos repetidos, FALHOU e CONCLUIDA não chamam o provider. */
    public void processar(UUID complementoId) {
        if (complementoId == null) {
            return;
        }
        String id = complementoId.toString();
        String token = UUID.randomUUID().toString();
        Tentativa tentativa = transactionTemplate.execute(status -> reivindicar(id, token));
        if (tentativa == null) {
            return;
        }
        try {
            ResultadoComparacaoIa bruto = comparador.comparar(tentativa.solicitacao());
            ResultadoComparacaoIa validado = validator.validar(tentativa.solicitacao(), bruto);
            String json = serializar(validado);
            ObservacaoImagem observacaoDetalhe = validado.observacaoDetalhe();
            String observacaoJson = serializar(observacaoDetalhe);
            boolean gravou = Boolean.TRUE.equals(transactionTemplate.execute(status ->
                    concluir(id, token, json, observacaoJson, tentativa.imagemDetalheId())));
            if (!gravou) {
                LOGGER.info("Resposta descartada para o complemento {}: tentativa obsoleta ou registro removido.", complementoId);
            } else {
                LOGGER.info("Comparação concluída: complemento={}, resultado={}, correspondencia={}, modelo={}",
                        complementoId, validado.resultadoComparacao(), validado.correspondencia(), validado.modelo());
            }
        } catch (RuntimeException falha) {
            LOGGER.warn("Comparação do complemento {} falhou: {}", complementoId, falha.toString());
            transactionTemplate.executeWithoutResult(status -> falhar(id, token, tentativa.imagemDetalheId()));
        }
    }

    /**
     * Snapshot imutável das comparações para o documento v3: concluídas e dispensadas, em ordem de
     * criação. Pendentes e falhas ainda não tratadas ficam de fora (o envio da vistoria já as bloqueia).
     */
    public List<AnaliseVistoria.ComplementoAnalise> snapshotsDaVistoria(Long vistoriaId) {
        List<AnaliseVistoria.ComplementoAnalise> snapshots = new ArrayList<>();
        for (ComplementoFotografico complemento : complementoRepository.findByVistoriaIdOrderByDataCriacaoAscIdAsc(vistoriaId)) {
            ReferenciaAchado origem = new ReferenciaAchado(
                    complemento.getImagemOrigem().getId(), complemento.getIndiceAchado(), complemento.getAnaliseHash());
            Long detalheId = complemento.getImagemDetalhe().getId();
            if (complemento.getStatus() == StatusAnaliseImagem.CONCLUIDA) {
                try {
                    ResultadoComparacaoIa resultado = mapper.readValue(complemento.getResultadoJson(), ResultadoComparacaoIa.class);
                    snapshots.add(new AnaliseVistoria.ComplementoAnalise(
                            complemento.getId(), origem, detalheId, false, resultado.correspondencia(),
                            resultado.resultadoComparacao(), resultado.indicesAchadosRelacionados(), resultado.limitacoes(),
                            resultado.modelo(), resultado.versaoPrompt(), complemento.getManifestacoesAnteriores()));
                } catch (JsonProcessingException exception) {
                    throw new IllegalStateException("Resultado do esclarecimento ilegível.", exception);
                }
            } else if (complemento.getStatus() == StatusAnaliseImagem.FALHOU && complemento.getDispensadoEm() != null) {
                snapshots.add(new AnaliseVistoria.ComplementoAnalise(
                        complemento.getId(), origem, detalheId, true, null, null, List.of(),
                        List.of("Esclarecimento dispensado após falha técnica."), null, null,
                        complemento.getManifestacoesAnteriores()));
            }
        }
        return snapshots;
    }

    private Tentativa reivindicar(String id, String token) {
        ComplementoFotografico complemento = complementoRepository.findById(id).orElse(null);
        if (complemento == null || complemento.getStatus() != StatusAnaliseImagem.PENDENTE) {
            return null;
        }
        if (complementoRepository.reivindicar(id, token) != 1) {
            return null;
        }
        Long detalheId = complemento.getImagemDetalhe().getId();
        imagemRepository.reivindicarParaProcessamento(detalheId);
        try {
            return new Tentativa(detalheId, montarSolicitacao(complementoRepository.findById(id).orElseThrow()));
        } catch (RuntimeException falha) {
            // Não montou o pedido (arquivo/ambiente inválido): falha técnica persistida, sem chamar o provider.
            LOGGER.warn("Complemento {} não pôde ser preparado para comparação: {}", id, falha.toString());
            falhar(id, token, detalheId);
            return null;
        }
    }

    private SolicitacaoComparacaoIa montarSolicitacao(ComplementoFotografico complemento) {
        var original = complemento.getImagemOrigem();
        var detalhe = complemento.getImagemDetalhe();
        ObservacaoAchado achado = achadoDoSnapshot(complemento);
        ReferenciaAchado origem = new ReferenciaAchado(
                original.getId(), complemento.getIndiceAchado(), complemento.getAnaliseHash());
        return new SolicitacaoComparacaoIa(
                complemento.getVistoria().getId(),
                complemento.getId(),
                origem,
                imagemAnaliseService.evidenciaPara(original),
                imagemAnaliseService.evidenciaPara(detalhe),
                achado);
    }

    /** O achado é o que a pessoa viu ao pedir a foto, não a análise atual da foto de origem. */
    private ObservacaoAchado achadoDoSnapshot(ComplementoFotografico complemento) {
        try {
            JsonNode no = mapper.readTree(complemento.getOrigemSnapshot()).path("achado");
            return mapper.treeToValue(no, ObservacaoAchado.class);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Snapshot do ponto de origem ilegível.", exception);
        }
    }

    private boolean concluir(String id, String token, String resultadoJson, String observacaoJson, Long detalheId) {
        Optional<ComplementoFotografico> atual = complementoRepository.findByIdParaAtualizacao(id);
        if (atual.isEmpty() || !tentativaVigente(atual.get(), token)) {
            return false;
        }
        var imagem = imagemRepository.findById(detalheId);
        if (imagem.isEmpty()) {
            return false;
        }
        ComplementoFotografico complemento = atual.get();
        complemento.concluir(resultadoJson, LocalDateTime.now(clock));
        complementoRepository.saveAndFlush(complemento);
        imagem.get().registrarAnaliseIndividual(observacaoJson);
        imagemRepository.saveAndFlush(imagem.get());
        return true;
    }

    private void falhar(String id, String token, Long detalheId) {
        Optional<ComplementoFotografico> atual = complementoRepository.findByIdParaAtualizacao(id);
        if (atual.isEmpty() || !tentativaVigente(atual.get(), token)) {
            return;
        }
        ComplementoFotografico complemento = atual.get();
        complemento.falhar();
        complementoRepository.saveAndFlush(complemento);
        imagemRepository.findById(detalheId).ifPresent(imagem -> {
            imagem.falharAnaliseIndividual();
            imagemRepository.saveAndFlush(imagem);
        });
    }

    private boolean tentativaVigente(ComplementoFotografico complemento, String token) {
        return complemento.getStatus() == StatusAnaliseImagem.PROCESSANDO
                && token.equals(complemento.getTentativaToken());
    }

    private String serializar(Object valor) {
        try {
            return mapper.writeValueAsString(valor);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Não foi possível serializar o resultado da comparação.", exception);
        }
    }

    private record Tentativa(Long imagemDetalheId, SolicitacaoComparacaoIa solicitacao) {
    }
}
