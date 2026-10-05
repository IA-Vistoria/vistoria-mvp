package br.com.vistoriapredial.vistoria.application.analysis;

import br.com.vistoriapredial.vistoria.application.IaIntegrationService;
import br.com.vistoriapredial.vistoria.domain.AmbienteVistoria;
import br.com.vistoriapredial.vistoria.domain.CategoriaEvidencia;
import br.com.vistoriapredial.vistoria.domain.ImagemVistoria;
import br.com.vistoriapredial.vistoria.domain.TipoAmbiente;
import br.com.vistoriapredial.vistoria.domain.TipoImovel;
import br.com.vistoriapredial.vistoria.domain.Vistoria;
import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import br.com.vistoriapredial.vistoria.persistence.VistoriaRepository;
import com.fasterxml.jackson.databind.JsonNode;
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
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import org.slf4j.LoggerFactory;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class VistoriaAnalysisProcessorTest {

    private static final LocalDateTime CONCLUSAO = LocalDateTime.of(2026, 9, 30, 20, 0);

    @Mock
    private VistoriaRepository repository;

    @Mock
    private IaIntegrationService iaIntegrationService;

    @Mock
    private ImagemAnaliseService imagemAnaliseService;

    @Mock
    private TransactionTemplate transactionTemplate;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final AtomicBoolean transacaoAtiva = new AtomicBoolean();
    private VistoriaAnalysisProcessor processor;
    private Vistoria vistoria;

    @BeforeEach
    void setUp() {
        when(transactionTemplate.execute(any())).thenAnswer(invocation -> {
            TransactionCallback<?> callback = invocation.getArgument(0);
            transacaoAtiva.set(true);
            try {
                return callback.doInTransaction(new SimpleTransactionStatus());
            } finally {
                transacaoAtiva.set(false);
            }
        });
        processor = new VistoriaAnalysisProcessor(
                repository,
                iaIntegrationService,
                imagemAnaliseService,
                new AnaliseVistoriaDocumentFactory(objectMapper, new ResultadoAnaliseCalculator()),
                new PreLaudoParser(objectMapper),
                transactionTemplate,
                Clock.fixed(Instant.parse("2026-09-30T20:00:00Z"), ZoneOffset.UTC));
        vistoria = vistoriaPendente("uploads/sala.jpg", CategoriaEvidencia.VISAO_GERAL);
        when(repository.findById(10L)).thenReturn(Optional.of(vistoria));
    }

    @Test
    void deveColocarEmRevisaoDepoisDeAnaliseContextualValida() {
        when(imagemAnaliseService.obterResultado(20L)).thenReturn(observacaoSemAchados("uploads/sala.jpg"));

        processor.process(10L);

        assertThat(vistoria.getStatus()).isEqualTo(VistoriaStatus.REVISAO_PENDENTE);
        assertThat(vistoria.getPreLaudoIa()).isNotBlank();
        assertThat(vistoria.getDataConclusao()).isEqualTo(CONCLUSAO);
        verify(repository).saveAndFlush(vistoria);
    }

    @Test
    void devePreservarImagemAmbienteCategoriaECaminhoNaMontagemFinal() throws Exception {
        when(imagemAnaliseService.obterResultado(20L)).thenReturn(observacaoSemAchados("uploads/sala.jpg"));

        processor.process(10L);

        ArgumentCaptor<Long> imagemIdCaptor = ArgumentCaptor.forClass(Long.class);
        verify(imagemAnaliseService).obterResultado(imagemIdCaptor.capture());
        assertThat(imagemIdCaptor.getValue()).isEqualTo(20L);

        JsonNode image = objectMapper.readTree(vistoria.getPreLaudoIa()).path("images").get(0);
        assertThat(image.path("imageId").asLong()).isEqualTo(20L);
        assertThat(image.path("storagePath").textValue()).isEqualTo("uploads/sala.jpg");
        assertThat(image.path("environment").path("id").asLong()).isEqualTo(30L);
        assertThat(image.path("environment").path("name").textValue()).isEqualTo("Sala integrada");
        assertThat(image.path("environment").path("category").textValue()).isEqualTo("VISAO_GERAL");
    }

    @Test
    void deveExecutarChamadaExternaForaDaTransacao() {
        when(imagemAnaliseService.obterResultado(any())).thenAnswer(invocation -> {
            assertThat(transacaoAtiva).isFalse();
            return observacaoSemAchados("uploads/sala.jpg");
        });

        processor.process(10L);

        verify(imagemAnaliseService).obterResultado(any());
    }

    @Test
    void devePersistirFalhaSemDocumentoFabricadoQuandoProviderFalha() {
        when(iaIntegrationService.provedor()).thenReturn("oci");
        when(iaIntegrationService.modelo()).thenReturn("google.gemini-2.5-flash");
        when(imagemAnaliseService.obterResultado(any()))
                .thenThrow(new IllegalStateException("provider unavailable"));

        Logger logger = (Logger) LoggerFactory.getLogger(VistoriaAnalysisProcessor.class);
        ListAppender<ILoggingEvent> appender = new ListAppender<>();
        appender.start();
        logger.addAppender(appender);

        try {
            processor.process(10L);

            String logs = appender.list.stream()
                    .map(ILoggingEvent::getFormattedMessage)
                    .reduce("", (left, right) -> left + "\n" + right);
            assertThat(logs)
                    .contains("provedor=oci")
                    .contains("modelo=google.gemini-2.5-flash")
                    .contains("categoria=FALHA_NAO_CLASSIFICADA")
                    .contains("duracaoMs=")
                    .doesNotContain("provider unavailable");
        } finally {
            logger.detachAppender(appender);
            appender.stop();
        }

        assertThat(vistoria.getStatus()).isEqualTo(VistoriaStatus.FALHA_IA);
        assertThat(vistoria.getPreLaudoIa()).isNull();
        assertThat(vistoria.getDataConclusao()).isNull();
        verify(repository).saveAndFlush(vistoria);
    }

    @Test
    void devePersistirFalhaQuandoResultadoPorImagemNaoCorrespondeAEvidencia() {
        // Observação com um storagePath diferente do da evidência: o
        // DocumentFactory recusa montar o documento final com isso, do mesmo
        // jeito que recusaria uma resposta de IA fora do contrato esperado.
        when(imagemAnaliseService.obterResultado(any()))
                .thenReturn(observacaoSemAchados("uploads/outra-imagem.jpg"));

        processor.process(10L);

        assertThat(vistoria.getStatus()).isEqualTo(VistoriaStatus.FALHA_IA);
        assertThat(vistoria.getPreLaudoIa()).isNull();
        verify(repository).saveAndFlush(vistoria);
    }

    @Test
    void deveFalharAntesDoProviderQuandoEvidenciaNaoPossuiContexto() {
        Vistoria semContexto = new Vistoria();
        semContexto.setId(10L);
        semContexto.setStatus(VistoriaStatus.AGUARDANDO_IA);
        ImagemVistoria imagem = new ImagemVistoria();
        imagem.setId(20L);
        imagem.setUrl("uploads/legada.jpg");
        semContexto.getImagens().add(imagem);
        when(repository.findById(10L)).thenReturn(Optional.of(semContexto));

        processor.process(10L);

        verifyNoInteractions(imagemAnaliseService);
        assertThat(semContexto.getStatus()).isEqualTo(VistoriaStatus.FALHA_IA);
        assertThat(semContexto.getPreLaudoIa()).isNull();
    }

    @Test
    void deveFalharAntesDoProviderQuandoExtensaoNaoIdentificaTipoSuportado() {
        Vistoria tipoDesconhecido =
                vistoriaPendente("uploads/sala.bin", CategoriaEvidencia.VISAO_GERAL);
        when(repository.findById(10L)).thenReturn(Optional.of(tipoDesconhecido));

        processor.process(10L);

        verifyNoInteractions(imagemAnaliseService);
        assertThat(tipoDesconhecido.getStatus()).isEqualTo(VistoriaStatus.FALHA_IA);
    }

    @Test
    void deveIgnorarEventoQuandoVistoriaNaoEstaMaisPendente() {
        vistoria.setStatus(VistoriaStatus.FALHA_IA);

        processor.process(10L);

        verifyNoInteractions(imagemAnaliseService);
        verify(repository, never()).saveAndFlush(any());
    }

    @Test
    void execucaoDuplicadaNaoDeveChamarProviderNemSobrescreverRelatorioConcluido() {
        when(imagemAnaliseService.obterResultado(20L)).thenReturn(observacaoSemAchados("uploads/sala.jpg"));

        processor.process(10L);
        String primeiroDocumento = vistoria.getPreLaudoIa();
        processor.process(10L);

        verify(imagemAnaliseService, times(1)).obterResultado(eq(20L));
        verify(repository, times(1)).saveAndFlush(vistoria);
        assertThat(vistoria.getPreLaudoIa()).isEqualTo(primeiroDocumento);
    }

    @Test
    void resultadoAtrasadoNaoDeveSobrescreverRelatorioConcluidoPorOutraExecucao() {
        Vistoria concluida = vistoriaPendente("uploads/sala.jpg", CategoriaEvidencia.VISAO_GERAL);
        concluida.registrarAnalise("documento anterior", CONCLUSAO.minusMinutes(1));
        when(repository.findById(10L))
                .thenReturn(Optional.of(vistoria), Optional.of(concluida));
        when(imagemAnaliseService.obterResultado(any())).thenReturn(observacaoSemAchados("uploads/sala.jpg"));

        Logger logger = (Logger) LoggerFactory.getLogger(VistoriaAnalysisProcessor.class);
        ListAppender<ILoggingEvent> appender = new ListAppender<>();
        appender.start();
        logger.addAppender(appender);

        try {
            processor.process(10L);

            assertThat(appender.list.stream()
                    .map(ILoggingEvent::getFormattedMessage))
                    .anyMatch(message -> message.contains("categoria=RESULTADO_DESCARTADO"))
                    .noneMatch(message -> message.startsWith("Análise concluída"));
        } finally {
            logger.detachAppender(appender);
            appender.stop();
        }

        verify(repository, never()).saveAndFlush(any());
        assertThat(concluida.getPreLaudoIa()).isEqualTo("documento anterior");
        assertThat(concluida.getStatus()).isEqualTo(VistoriaStatus.REVISAO_PENDENTE);
    }

    @Test
    void falhaAtrasadaNaoDeveApagarRelatorioConcluidoPorOutraExecucao() {
        Vistoria concluida = vistoriaPendente("uploads/sala.jpg", CategoriaEvidencia.VISAO_GERAL);
        concluida.registrarAnalise("documento anterior", CONCLUSAO.minusMinutes(1));
        when(repository.findById(10L))
                .thenReturn(Optional.of(vistoria), Optional.of(concluida));
        when(imagemAnaliseService.obterResultado(any()))
                .thenThrow(new IllegalStateException("timeout"));

        processor.process(10L);

        verify(repository, never()).saveAndFlush(any());
        assertThat(concluida.getPreLaudoIa()).isEqualTo("documento anterior");
        assertThat(concluida.getStatus()).isEqualTo(VistoriaStatus.REVISAO_PENDENTE);
    }

    private Vistoria vistoriaPendente(String path, CategoriaEvidencia categoria) {
        Vistoria result = new Vistoria();
        result.setId(10L);
        result.setStatus(VistoriaStatus.AGUARDANDO_IA);
        AmbienteVistoria ambiente = AmbienteVistoria.criar(
                TipoAmbiente.SALA, "Sala integrada", 0);
        result.configurarRoteiro(TipoImovel.APARTAMENTO, List.of(ambiente));
        ReflectionTestUtils.setField(ambiente, "id", 30L);
        ImagemVistoria imagem = new ImagemVistoria(
                result,
                ambiente,
                categoria,
                path,
                LocalDateTime.of(2026, 9, 30, 19, 30));
        imagem.setId(20L);
        result.getImagens().add(imagem);
        return result;
    }

    private AnaliseVistoriaDocumentFactory.ObservacaoImagem observacaoSemAchados(String storagePath) {
        return new AnaliseVistoriaDocumentFactory.ObservacaoImagem(
                storagePath,
                AnaliseVistoria.QualidadeEvidencia.SUFICIENTE,
                "A imagem permite avaliar visualmente o ambiente.",
                List.of(),
                null,
                List.of());
    }
}
