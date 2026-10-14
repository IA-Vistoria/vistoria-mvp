package br.com.vistoriapredial.vistoria.application.analysis;

import br.com.vistoriapredial.vistoria.application.IaIntegrationService;
import br.com.vistoriapredial.vistoria.application.ia.EvidenciaAnaliseIa;
import br.com.vistoriapredial.vistoria.domain.AmbienteVistoria;
import br.com.vistoriapredial.vistoria.domain.CategoriaEvidencia;
import br.com.vistoriapredial.vistoria.domain.ElementoInspecao;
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
import java.util.Set;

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
        imagem.setElementoAlvo(ElementoInspecao.JANELA_ESQUADRIA);

        service.processar(20L);

        verify(iaIntegrationService).analisarImagem(eq(10L), captor.capture());
        assertThat(captor.getValue().imagemId()).isEqualTo(20L);
        assertThat(captor.getValue().ambienteId()).isEqualTo(30L);
        assertThat(captor.getValue().ambienteNome()).isEqualTo("Sala integrada");
        assertThat(captor.getValue().storagePath()).isEqualTo("uploads/sala.jpg");
        assertThat(captor.getValue().elementoAlvo()).isEqualTo("JANELA_ESQUADRIA");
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

    @Test
    void deveConstruirContextoEnriquecidoComObservacoesOrdenadasESemSujeira() throws Exception {
        Vistoria vistoria = imagem.getVistoria();
        AmbienteVistoria ambiente = imagem.getAmbiente();
        org.springframework.test.util.ReflectionTestUtils.setField(imagem, "categoria", CategoriaEvidencia.DETALHE);

        // Foto 21: Visão Geral (id 21L, mais antiga que 23L) com fissura na parede e elementos visíveis
        ImagemVistoria img21 = new ImagemVistoria(
                vistoria, ambiente, CategoriaEvidencia.VISAO_GERAL, "uploads/sala-ampla.jpg",
                LocalDateTime.of(2026, 10, 5, 11, 0));
        img21.setId(21L);
        img21.marcarProcessando();
        img21.registrarAnaliseIndividual(objectMapper.writeValueAsString(new AnaliseVistoriaDocumentFactory.ObservacaoImagem(
                "uploads/sala-ampla.jpg",
                AnaliseVistoria.QualidadeEvidencia.SUFICIENTE,
                "Sala ampla",
                List.of(),
                null,
                List.of(new AnaliseVistoriaDocumentFactory.ObservacaoAchado(
                        "Integridade", "parede", "fissura", "Trinca vertical na parede", "traço", "impacto",
                        AnaliseVistoria.GravidadeAchado.ALTA, AnaliseVistoria.ConfiancaAchado.ALTA,
                        "reparo", "parede", "olhe a trinca", null, "TRINCA", null, List.of(),
                        "PAREDES", "TRINCA_FISSURA")),
                "reply",
                List.of("PAREDES", "TETO_FORRO"))));
        vistoria.getImagens().add(img21);

        // Foto 22: Detalhe (id 22L) com SUJEIRA de obra (deve ser filtrada fora das observacoesAnteriores)
        ImagemVistoria img22 = new ImagemVistoria(
                vistoria, ambiente, CategoriaEvidencia.DETALHE, "uploads/sala-poeira.jpg",
                LocalDateTime.of(2026, 10, 5, 11, 10));
        img22.setId(22L);
        img22.marcarProcessando();
        img22.registrarAnaliseIndividual(objectMapper.writeValueAsString(new AnaliseVistoriaDocumentFactory.ObservacaoImagem(
                "uploads/sala-poeira.jpg",
                AnaliseVistoria.QualidadeEvidencia.SUFICIENTE,
                "Poeira",
                List.of(),
                null,
                List.of(new AnaliseVistoriaDocumentFactory.ObservacaoAchado(
                        "Limpeza", "piso", "sujeira", "Poeira de gesso no piso", "pó", "sujo",
                        AnaliseVistoria.GravidadeAchado.BAIXA, AnaliseVistoria.ConfiancaAchado.ALTA,
                        "limpar", "piso", "limpeza fina", null, "LIMPEZA_OBRA", null, List.of(),
                        "PISO_RODAPE", "SUJEIRA")),
                "reply",
                List.of("PISO_RODAPE"))));
        vistoria.getImagens().add(img22);

        // Foto 23: Detalhe (id 23L, mais recente que 21L) com dano na porta
        ImagemVistoria img23 = new ImagemVistoria(
                vistoria, ambiente, CategoriaEvidencia.DETALHE, "uploads/sala-porta.jpg",
                LocalDateTime.of(2026, 10, 5, 11, 20));
        img23.setId(23L);
        img23.marcarProcessando();
        img23.registrarAnaliseIndividual(objectMapper.writeValueAsString(new AnaliseVistoriaDocumentFactory.ObservacaoImagem(
                "uploads/sala-porta.jpg",
                AnaliseVistoria.QualidadeEvidencia.SUFICIENTE,
                "Porta",
                List.of(),
                null,
                List.of(new AnaliseVistoriaDocumentFactory.ObservacaoAchado(
                        "Acabamento", "porta", "dano", "Lasca na pintura da porta", "marca", "estético",
                        AnaliseVistoria.GravidadeAchado.BAIXA, AnaliseVistoria.ConfiancaAchado.MEDIA,
                        "pintar", "porta", "verifique a porta", null, "PORTA", null, List.of(),
                        "PORTA", "LASCA_FURO_AMASSADO")),
                "reply",
                List.of("PORTA"))));
        vistoria.getImagens().add(img23);

        when(iaIntegrationService.analisarImagem(eq(10L), any())).thenReturn(observacaoJson());

        service.processar(20L);

        ArgumentCaptor<EvidenciaAnaliseIa> captor = ArgumentCaptor.forClass(EvidenciaAnaliseIa.class);
        verify(iaIntegrationService).analisarImagem(eq(10L), captor.capture());
        EvidenciaAnaliseIa evidencia = captor.getValue();

        // 1. Mais recentes primeiro (23 antes de 21) e sem sujeira (22 excluída):
        assertThat(evidencia.observacoesAnteriores()).hasSize(2);
        assertThat(evidencia.observacoesAnteriores().get(0))
                .startsWith("Porta · lasca, furo ou amassado · gravidade BAIXA · Lasca na pintura da porta");
        assertThat(evidencia.observacoesAnteriores().get(1))
                .startsWith("Paredes · trinca ou fissura · gravidade ALTA · Trinca vertical na parede");

        // 2. Elementos com foto ampla pegam só das fotos VISAO_GERAL (img21)
        assertThat(evidencia.elementosComFotoAmpla()).containsExactlyInAnyOrder("PAREDES", "TETO_FORRO");

        // 3. Fotos no ambiente: 1 visão geral (img21) e 3 detalhe (img22, img23, imagem 20)
        assertThat(evidencia.fotosNoAmbiente().visaoGeral()).isEqualTo(1);
        assertThat(evidencia.fotosNoAmbiente().detalhe()).isEqualTo(3);

        // 4. Falta fotografar exclui os já fotografados
        assertThat(evidencia.jaFotografados()).contains("PAREDES", "TETO_FORRO", "PISO_RODAPE", "PORTA");
        assertThat(evidencia.faltaFotografar()).doesNotContain("PAREDES", "TETO_FORRO", "PISO_RODAPE", "PORTA");
    }

    @Test
    void fotoInsuficienteNaoContaComoCobertura() throws Exception {
        var anterior = new ImagemVistoria(imagem.getVistoria(), imagem.getAmbiente(),
                CategoriaEvidencia.VISAO_GERAL, "escura.jpg", LocalDateTime.now());
        anterior.setId(21L);
        anterior.marcarProcessando();
        anterior.registrarAnaliseIndividual(objectMapper.writeValueAsString(new AnaliseVistoriaDocumentFactory.ObservacaoImagem(
                "escura.jpg", AnaliseVistoria.QualidadeEvidencia.INSUFICIENTE, "Escura", List.of("Sem luz"),
                "Acenda a luz", List.of(), null, List.of("PORTA"))));
        imagem.getVistoria().getImagens().add(anterior);
        when(iaIntegrationService.analisarImagem(any(), any())).thenReturn(observacaoJson());
        service.processar(20L);
        var captor = ArgumentCaptor.forClass(EvidenciaAnaliseIa.class);
        verify(iaIntegrationService).analisarImagem(eq(10L), captor.capture());
        assertThat(captor.getValue().jaFotografados()).doesNotContain("PORTA");
        assertThat(captor.getValue().elementosComFotoAmpla()).doesNotContain("PORTA");
        assertThat(captor.getValue().faltaFotografar()).contains("PORTA");
    }

    @Test
    void itemDispensadoSaiDeFaltaFotografar() {
        ReflectionTestUtils.setField(imagem.getAmbiente(), "elementosDispensados",
                Set.of(ElementoInspecao.JANELA_ESQUADRIA));
        when(iaIntegrationService.analisarImagem(eq(10L), any())).thenReturn(observacaoJson());

        service.processar(20L);

        ArgumentCaptor<EvidenciaAnaliseIa> captor = ArgumentCaptor.forClass(EvidenciaAnaliseIa.class);
        verify(iaIntegrationService).analisarImagem(eq(10L), captor.capture());
        assertThat(captor.getValue().faltaFotografar()).doesNotContain("JANELA_ESQUADRIA");
    }

    @Test
    void hipoteseDeBaixaConfiancaNaoEhRepetidaNaMemoria() throws Exception {
        var anterior = new ImagemVistoria(imagem.getVistoria(), imagem.getAmbiente(),
                CategoriaEvidencia.DETALHE, "hipotese.jpg", LocalDateTime.now());
        anterior.setId(21L);
        anterior.marcarProcessando();
        anterior.registrarAnaliseIndividual(objectMapper.writeValueAsString(new AnaliseVistoriaDocumentFactory.ObservacaoImagem(
                "hipotese.jpg", AnaliseVistoria.QualidadeEvidencia.SUFICIENTE, "Hipótese", List.of(), null,
                List.of(new AnaliseVistoriaDocumentFactory.ObservacaoAchado("C", "parede", "mancha", "Talvez umidade",
                        "sombra", "não determinado", AnaliseVistoria.GravidadeAchado.MEDIA,
                        AnaliseVistoria.ConfiancaAchado.BAIXA, "refotografar", "parede", null, null)))));
        imagem.getVistoria().getImagens().add(anterior);
        when(iaIntegrationService.analisarImagem(any(), any())).thenReturn(observacaoJson());
        service.processar(20L);
        var captor = ArgumentCaptor.forClass(EvidenciaAnaliseIa.class);
        verify(iaIntegrationService).analisarImagem(eq(10L), captor.capture());
        assertThat(captor.getValue().observacoesAnteriores()).isEmpty();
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
