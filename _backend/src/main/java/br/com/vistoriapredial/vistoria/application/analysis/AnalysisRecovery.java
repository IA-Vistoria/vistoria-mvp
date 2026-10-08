package br.com.vistoriapredial.vistoria.application.analysis;

import br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem;
import br.com.vistoriapredial.vistoria.persistence.ImagemVistoriaRepository;
import br.com.vistoriapredial.vistoria.persistence.VistoriaRepository;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

/** Recupera trabalho de IA que ficou em andamento quando a aplicação caiu. */
@Component
public class AnalysisRecovery {

    private final ImagemVistoriaRepository imagemRepository;
    private final VistoriaRepository vistoriaRepository;
    private final ImagemAnaliseService imagemAnaliseService;
    private final VistoriaAnalysisProcessor vistoriaAnalysisProcessor;

    public AnalysisRecovery(
            ImagemVistoriaRepository imagemRepository,
            VistoriaRepository vistoriaRepository,
            ImagemAnaliseService imagemAnaliseService,
            VistoriaAnalysisProcessor vistoriaAnalysisProcessor) {
        this.imagemRepository = imagemRepository;
        this.vistoriaRepository = vistoriaRepository;
        this.imagemAnaliseService = imagemAnaliseService;
        this.vistoriaAnalysisProcessor = vistoriaAnalysisProcessor;
    }

    @Async("analysisExecutor")
    @EventListener(ApplicationReadyEvent.class)
    public void onApplicationReady() {
        recuperarAnalisesInterrompidas();
    }

    void recuperarAnalisesInterrompidas() {
        imagemRepository.findByStatusAnalise(StatusAnaliseImagem.PROCESSANDO).stream()
                .map(imagem -> imagem.getId())
                .forEach(imagemAnaliseService::recuperarEProcessar);

        vistoriaRepository.findByStatus(br.com.vistoriapredial.vistoria.domain.VistoriaStatus.AGUARDANDO_IA).stream()
                .map(vistoria -> vistoria.getId())
                .forEach(vistoriaAnalysisProcessor::process);
    }
}
