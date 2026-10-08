package br.com.vistoriapredial.vistoria.application.analysis;

import br.com.vistoriapredial.vistoria.application.IaIntegrationService;
import br.com.vistoriapredial.vistoria.application.ia.EvidenciaAnaliseIa;
import br.com.vistoriapredial.vistoria.domain.AmbienteVistoria;
import br.com.vistoriapredial.vistoria.domain.CategoriaEvidencia;
import br.com.vistoriapredial.vistoria.domain.ImagemVistoria;
import br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem;
import br.com.vistoriapredial.vistoria.domain.TipoAmbiente;
import br.com.vistoriapredial.vistoria.domain.TipoImovel;
import br.com.vistoriapredial.vistoria.domain.Vistoria;
import br.com.vistoriapredial.vistoria.persistence.ImagemVistoriaRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.support.SimpleTransactionStatus;
import org.springframework.transaction.support.TransactionCallback;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ImagemAnaliseServiceTest {

    @Mock
    private ImagemVistoriaRepository imagemRepository;

    @Mock
    private IaIntegrationService iaIntegrationService;

    @Mock
    private TransactionTemplate transactionTemplate;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private ImagemAnaliseService service;
    private ImagemVistoria imagem;

    @BeforeEach
    void setUp() {
        lenient().when(transactionTemplate.execute(any())).thenAnswer(invocation -> {
            TransactionCallback<?> callback = invocation.getArgument(0);
            return callback.doInTransaction(new SimpleTransactionStatus());
        });
        service = new ImagemAnaliseService(imagemRepository, iaIntegrationService, objectMapper, transactionTemplate);
        imagem = imagemPendente();
        lenient().when(imagemRepository.findById(20L)).thenReturn(Optional.of(imagem));
        lenient().when(imagemRepository.reivindicarParaProcessamento(20L)).thenReturn(1);
        lenient().when(imagemRepository.saveAndFlush(any())).thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void deveProcessarImagemPendenteEConcluirComSucesso() {
        when(iaIntegrationService.analisarImagem(eq(10L), any())).thenReturn(observacaoJson());

        service.processar(20L);

        assertThat(imagem.getStatusAnalise()).isEqualTo(StatusAnaliseImagem.CONCLUIDA);
        assertThat(imagem.getAnaliseJson()).isEqualTo(observacaoJson());
    }

    @Test
    void naoDeveChamarProvedorDeNovoQuandoImagemJaEstaProcessando() {
        imagem.marcarProcessando();

        service.processar(20L);

        verify(iaIntegrationService, never()).analisarImagem(any(), any());
    }

    @Test
    void naoDeveChamarProvedorDeNovoQuandoImagemJaFoiConcluida() {
        imagem.marcarProcessando();
        imagem.registrarAnaliseIndividual(observacaoJson());

        service.processar(20L);

        verify(iaIntegrationService, never()).analisarImagem(any(), any());
    }

    @Test
    void deveMarcarFalhaERepropagarQuandoProvedorFalha() {
        when(iaIntegrationService.analisarImagem(eq(10L), any()))
                .thenThrow(new IllegalStateException("provider unavailable"));

        assertThatThrownBy(() -> service.processar(20L))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("provider unavailable");

        assertThat(imagem.getStatusAnalise()).isEqualTo(StatusAnaliseImagem.FALHOU);
        assertThat(imagem.getAnaliseJson()).isNull();
    }

    @Test
    void devePassarVistoriaEEvidenciaCorretasParaOProvedor() {
        when(iaIntegrationService.analisarImagem(any(), any())).thenReturn(observacaoJson());
        ArgumentCaptor<EvidenciaAnaliseIa> captor = ArgumentCaptor.forClass(EvidenciaAnaliseIa.class);

        service.processar(20L);

        verify(iaIntegrationService).analisarImagem(eq(10L), captor.capture());
        assertThat(captor.getValue().imagemId()).isEqualTo(20L);
        assertThat(captor.getValue().ambienteId()).isEqualTo(30L);
        assertThat(captor.getValue().ambienteNome()).isEqualTo("Sala integrada");
        assertThat(captor.getValue().storagePath()).isEqualTo("uploads/sala.jpg");
        assertThat(captor.getValue().contentType()).isEqualTo("image/jpeg");
    }

    @Test
    void obterResultadoDeveReaproveitarResultadoJaConcluidoSemChamarOProvedor() {
        imagem.marcarProcessando();
        imagem.registrarAnaliseIndividual(observacaoJson());

        AnaliseVistoriaDocumentFactory.ObservacaoImagem observacao = service.obterResultado(20L);

        assertThat(observacao.storagePath()).isEqualTo("uploads/sala.jpg");
        verify(iaIntegrationService, never()).analisarImagem(any(), any());
    }

    @Test
    void obterResultadoDeveProcessarAgoraQuandoAindaEstaPendente() {
        when(iaIntegrationService.analisarImagem(eq(10L), any())).thenReturn(observacaoJson());

        AnaliseVistoriaDocumentFactory.ObservacaoImagem observacao = service.obterResultado(20L);

        assertThat(observacao.storagePath()).isEqualTo("uploads/sala.jpg");
        assertThat(imagem.getStatusAnalise()).isEqualTo(StatusAnaliseImagem.CONCLUIDA);
    }

    private ImagemVistoria imagemPendente() {
        Vistoria vistoria = new Vistoria();
        vistoria.setId(10L);
        AmbienteVistoria ambiente = AmbienteVistoria.criar(TipoAmbiente.SALA, "Sala integrada", 0);
        vistoria.configurarRoteiro(TipoImovel.APARTAMENTO, List.of(ambiente));
        ReflectionTestUtils.setField(ambiente, "id", 30L);
        ImagemVistoria img = new ImagemVistoria(
                vistoria, ambiente, CategoriaEvidencia.VISAO_GERAL, "uploads/sala.jpg",
                LocalDateTime.of(2026, 10, 5, 12, 0));
        img.setId(20L);
        vistoria.getImagens().add(img);
        return img;
    }

    private String observacaoJson() {
        try {
            return objectMapper.writeValueAsString(new AnaliseVistoriaDocumentFactory.ObservacaoImagem(
                    "uploads/sala.jpg",
                    AnaliseVistoria.QualidadeEvidencia.SUFICIENTE,
                    "A imagem permite avaliar visualmente o ambiente.",
                    List.of(),
                    null,
                    List.of()));
        } catch (Exception exception) {
            throw new RuntimeException(exception);
        }
    }
}
