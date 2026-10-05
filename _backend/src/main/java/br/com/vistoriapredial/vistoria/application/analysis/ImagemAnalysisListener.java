package br.com.vistoriapredial.vistoria.application.analysis;

import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
public class ImagemAnalysisListener {

    private final ImagemAnaliseService imagemAnaliseService;

    public ImagemAnalysisListener(ImagemAnaliseService imagemAnaliseService) {
        this.imagemAnaliseService = imagemAnaliseService;
    }

    @Async("analysisExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onImagemEnviada(ImagemEnviadaEvent event) {
        imagemAnaliseService.processar(event.imagemId());
    }
}
