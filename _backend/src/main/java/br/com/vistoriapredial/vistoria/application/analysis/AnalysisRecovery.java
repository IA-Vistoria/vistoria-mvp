package br.com.vistoriapredial.vistoria.application.analysis;

import br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem;
import br.com.vistoriapredial.vistoria.persistence.ImagemVistoriaRepository;
import br.com.vistoriapredial.vistoria.persistence.VistoriaRepository;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.event.EventListener;
import org.springframework.core.task.TaskExecutor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.data.domain.PageRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;

/** Recupera trabalho de IA que ficou em andamento quando a aplicação caiu. */
@Component
public class AnalysisRecovery {

    private static final Logger LOGGER = LoggerFactory.getLogger(AnalysisRecovery.class);
    private static final int MAX_ITENS_POR_STATUS = 100;

    private final ImagemVistoriaRepository imagemRepository;
    private final VistoriaRepository vistoriaRepository;
    private final ImagemAnaliseService imagemAnaliseService;
    private final VistoriaAnalysisProcessor vistoriaAnalysisProcessor;
    private final TaskExecutor analysisExecutor;
    private final AtomicBoolean loteEmExecucao = new AtomicBoolean();

    @Autowired
    public AnalysisRecovery(
            ImagemVistoriaRepository imagemRepository,
            VistoriaRepository vistoriaRepository,
            ImagemAnaliseService imagemAnaliseService,
            VistoriaAnalysisProcessor vistoriaAnalysisProcessor,
            @Qualifier("analysisExecutor") TaskExecutor analysisExecutor) {
        this.imagemRepository = imagemRepository;
        this.vistoriaRepository = vistoriaRepository;
        this.imagemAnaliseService = imagemAnaliseService;
        this.vistoriaAnalysisProcessor = vistoriaAnalysisProcessor;
        this.analysisExecutor = analysisExecutor;
    }

    AnalysisRecovery(
            ImagemVistoriaRepository imagemRepository,
            VistoriaRepository vistoriaRepository,
            ImagemAnaliseService imagemAnaliseService,
            VistoriaAnalysisProcessor vistoriaAnalysisProcessor) {
        this(imagemRepository, vistoriaRepository, imagemAnaliseService,
                vistoriaAnalysisProcessor, Runnable::run);
    }

    @EventListener(ApplicationReadyEvent.class)
    public void onApplicationReady() {
        agendarLote(true);
    }

    @Scheduled(
            fixedDelayString = "${analysis.recovery.fixed-delay-ms:30000}",
            initialDelayString = "${analysis.recovery.initial-delay-ms:30000}")
    void agendarRecuperacaoPeriodica() {
        agendarLote(false);
    }

    private void agendarLote(boolean incluirProcessando) {
        if (!loteEmExecucao.compareAndSet(false, true)) {
            return;
        }
        try {
            RecoveryBatch batch = capturarPendencias(incluirProcessando);
            if (batch.vazio()) {
                loteEmExecucao.set(false);
                return;
            }
            analysisExecutor.execute(() -> {
                try {
                    processar(batch);
                } finally {
                    loteEmExecucao.set(false);
                }
            });
        } catch (RuntimeException exception) {
            loteEmExecucao.set(false);
            LOGGER.warn("Não foi possível capturar a fila de recuperação no startup; mantendo retry: {}",
                    exception.toString());
        }
    }

    void recuperarAnalisesInterrompidas() {
        processar(capturarPendencias(true));
    }

    private RecoveryBatch capturarPendencias(boolean incluirProcessando) {
        PageRequest limite = PageRequest.of(0, MAX_ITENS_POR_STATUS);
        return new RecoveryBatch(
                incluirProcessando
                        ? idsImagem(StatusAnaliseImagem.PROCESSANDO, limite)
                        : List.of(),
                idsImagem(StatusAnaliseImagem.PENDENTE, limite),
                vistoriaRepository.findByStatus(
                                br.com.vistoriapredial.vistoria.domain.VistoriaStatus.AGUARDANDO_IA,
                                limite)
                        .getContent().stream()
                        .map(vistoria -> vistoria.getId())
                        .toList());
    }

    private List<Long> idsImagem(StatusAnaliseImagem status, PageRequest limite) {
        return imagemRepository.findByStatusAnalise(status, limite).stream()
                .map(imagem -> imagem.getId())
                .toList();
    }

    private void processar(RecoveryBatch batch) {
        batch.imagensProcessando().forEach(id -> executarComFalhaIsolada(
                "imagem", id,
                () -> imagemAnaliseService.recuperarEProcessar(id)));
        batch.imagensPendentes().forEach(id -> executarComFalhaIsolada(
                "imagem", id, () -> imagemAnaliseService.processar(id)));
        batch.vistoriasAguardandoIa().forEach(id -> executarComFalhaIsolada(
                "vistoria", id, () -> vistoriaAnalysisProcessor.process(id)));
    }

    private void executarComFalhaIsolada(String tipo, Long id, Runnable trabalho) {
        try {
            trabalho.run();
        } catch (RuntimeException exception) {
            LOGGER.warn("Recuperação de {} {} falhou; mantendo estado para retry: {}",
                    tipo, id, exception.toString());
        }
    }

    private record RecoveryBatch(
            List<Long> imagensProcessando,
            List<Long> imagensPendentes,
            List<Long> vistoriasAguardandoIa) {

        private boolean vazio() {
            return imagensProcessando.isEmpty()
                    && imagensPendentes.isEmpty()
                    && vistoriasAguardandoIa.isEmpty();
        }
    }
}
