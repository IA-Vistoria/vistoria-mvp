package br.com.vistoriapredial.vistoria.application.analysis;

import br.com.vistoriapredial.vistoria.domain.ImagemVistoria;
import br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem;
import br.com.vistoriapredial.vistoria.domain.Vistoria;
import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import br.com.vistoriapredial.vistoria.persistence.ImagemVistoriaRepository;
import br.com.vistoriapredial.vistoria.persistence.VistoriaRepository;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;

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
        ImagemVistoria pendente = new ImagemVistoria();
        pendente.setId(42L);
        Vistoria vistoria = new Vistoria();
        vistoria.setId(77L);
        when(imagemRepository.findByStatusAnalise(eq(StatusAnaliseImagem.PROCESSANDO), any(Pageable.class)))
                .thenReturn(List.of(imagem));
        when(imagemRepository.findByStatusAnalise(eq(StatusAnaliseImagem.PENDENTE), any(Pageable.class)))
                .thenReturn(List.of(pendente));
        when(vistoriaRepository.findByStatus(eq(VistoriaStatus.AGUARDANDO_IA), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(vistoria)));

        new AnalysisRecovery(
                imagemRepository,
                vistoriaRepository,
                imagemAnaliseService,
                vistoriaAnalysisProcessor).recuperarAnalisesInterrompidas();

        verify(imagemAnaliseService).recuperarEProcessar(41L);
        verify(imagemAnaliseService).processar(42L);
        verify(vistoriaAnalysisProcessor).process(77L);
    }

    @Test
    void isolaFalhaDeUmaPendenciaEContinuaAsDemais() {
        ImagemVistoria primeira = new ImagemVistoria();
        primeira.setId(41L);
        ImagemVistoria segunda = new ImagemVistoria();
        segunda.setId(42L);
        when(imagemRepository.findByStatusAnalise(eq(StatusAnaliseImagem.PROCESSANDO), any(Pageable.class)))
                .thenReturn(List.of());
        when(imagemRepository.findByStatusAnalise(eq(StatusAnaliseImagem.PENDENTE), any(Pageable.class)))
                .thenReturn(List.of(primeira, segunda));
        when(vistoriaRepository.findByStatus(eq(VistoriaStatus.AGUARDANDO_IA), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of()));
        org.mockito.Mockito.doThrow(new IllegalStateException("falha transitória"))
                .when(imagemAnaliseService).processar(41L);

        new AnalysisRecovery(
                imagemRepository,
                vistoriaRepository,
                imagemAnaliseService,
                vistoriaAnalysisProcessor).recuperarAnalisesInterrompidas();

        verify(imagemAnaliseService).processar(42L);
    }
}
