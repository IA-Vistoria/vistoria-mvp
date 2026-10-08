package br.com.vistoriapredial.vistoria.application.analysis;

import br.com.vistoriapredial.vistoria.domain.ImagemVistoria;
import br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem;
import br.com.vistoriapredial.vistoria.domain.Vistoria;
import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import br.com.vistoriapredial.vistoria.persistence.ImagemVistoriaRepository;
import br.com.vistoriapredial.vistoria.persistence.VistoriaRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AnalysisRecoveryTest {

    @Mock
    private ImagemVistoriaRepository imagemRepository;

    @Mock
    private VistoriaRepository vistoriaRepository;

    @Mock
    private ImagemAnaliseService imagemAnaliseService;

    @Mock
    private VistoriaAnalysisProcessor vistoriaAnalysisProcessor;

    @Test
    void recuperaImagensProcessandoEVistoriasAguardandoIaSemTratarlasComoSucesso() {
        ImagemVistoria imagem = new ImagemVistoria();
        imagem.setId(41L);
        Vistoria vistoria = new Vistoria();
        vistoria.setId(77L);
        when(imagemRepository.findByStatusAnalise(StatusAnaliseImagem.PROCESSANDO))
                .thenReturn(List.of(imagem));
        when(vistoriaRepository.findByStatus(VistoriaStatus.AGUARDANDO_IA))
                .thenReturn(List.of(vistoria));

        new AnalysisRecovery(
                imagemRepository,
                vistoriaRepository,
                imagemAnaliseService,
                vistoriaAnalysisProcessor).recuperarAnalisesInterrompidas();

        verify(imagemAnaliseService).recuperarEProcessar(41L);
        verify(vistoriaAnalysisProcessor).process(77L);
    }
}
