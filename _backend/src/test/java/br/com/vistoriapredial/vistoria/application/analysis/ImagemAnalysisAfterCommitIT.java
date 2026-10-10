package br.com.vistoriapredial.vistoria.application.analysis;

import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import br.com.vistoriapredial.vistoria.domain.AmbienteVistoria;
import br.com.vistoriapredial.vistoria.domain.CategoriaEvidencia;
import br.com.vistoriapredial.vistoria.domain.ImagemVistoria;
import br.com.vistoriapredial.vistoria.domain.TipoAmbiente;
import br.com.vistoriapredial.vistoria.domain.TipoImovel;
import br.com.vistoriapredial.vistoria.domain.Vistoria;
import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem;
import br.com.vistoriapredial.vistoria.application.ia.EvidenciaAnaliseIa;
import br.com.vistoriapredial.vistoria.persistence.ImagemVistoriaRepository;
import br.com.vistoriapredial.vistoria.persistence.VistoriaRepository;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.ApplicationEventPublisher;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.after;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.when;

// O polling concorrente deve observar commits, sem reutilizar resultados antigos do H2.
@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:imagem-after-commit;MODE=Oracle;DB_CLOSE_DELAY=-1;OPTIMIZE_REUSE_RESULTS=FALSE")
@TestPropertySource(properties = "app.ia.provider=mock")
class ImagemAnalysisAfterCommitIT {

    @Autowired
    private TransactionTemplate transactionTemplate;

    @Autowired
    private ApplicationEventPublisher eventPublisher;

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Autowired
    private VistoriaRepository vistoriaRepository;

    @Autowired
    private ImagemVistoriaRepository imagemRepository;

    @Autowired
    private AnalysisRecovery analysisRecovery;

    @PersistenceContext
    private EntityManager entityManager;

    @MockBean
    private br.com.vistoriapredial.vistoria.application.IaIntegrationService iaIntegrationService;

    @Test
    void processaSomenteDepoisDoCommitEGravaResultado() {
        when(iaIntegrationService.analisarImagem(anyLong(), any())).thenAnswer(invocacao -> resultadoJson(
                        invocacao.getArgument(1, EvidenciaAnaliseIa.class).storagePath()));
        ImagemVistoria imagem = criarImagem("uploads/after-commit.jpg");

        transactionTemplate.executeWithoutResult(status ->
                eventPublisher.publishEvent(new ImagemEnviadaEvent(imagem.getId())));

        ImagemVistoria resultado = aguardar(imagem.getId(), StatusAnaliseImagem.CONCLUIDA);
        assertThat(resultado.getAnaliseJson()).isEqualTo(resultadoJson("uploads/after-commit.jpg"));
        verify(iaIntegrationService, timeout(5000)).analisarImagem(anyLong(), any());
    }

    @Test
    void naoProcessaEventoQuandoTransacaoFazRollback() {
        ImagemVistoria imagem = criarImagem("uploads/rollback.jpg");

        assertThatThrownBy(() -> transactionTemplate.executeWithoutResult(status -> {
            eventPublisher.publishEvent(new ImagemEnviadaEvent(imagem.getId()));
            status.setRollbackOnly();
            throw new IllegalStateException("rollback de teste");
        })).isInstanceOf(IllegalStateException.class);

        verify(iaIntegrationService, after(1000).never()).analisarImagem(any(), any());
        entityManager.clear();
        assertThat(imagemRepository.findById(imagem.getId())).get()
                .extracting(ImagemVistoria::getStatusAnalise)
                .isEqualTo(StatusAnaliseImagem.PENDENTE);
        assertThat(imagemRepository.findById(imagem.getId()).orElseThrow().getAnaliseJson()).isNull();
    }

    @Test
    void permiteRetryPersistidoDepoisDeFalhaDoProvedor() {
        when(iaIntegrationService.analisarImagem(anyLong(), any()))
                .thenThrow(new IllegalStateException("falha transitória"))
                .thenAnswer(invocacao -> resultadoJson(
                        invocacao.getArgument(1, EvidenciaAnaliseIa.class).storagePath()));
        ImagemVistoria imagem = criarImagem("uploads/retry.jpg");

        transactionTemplate.executeWithoutResult(status ->
                eventPublisher.publishEvent(new ImagemEnviadaEvent(imagem.getId())));
        ImagemVistoria falhou = aguardar(imagem.getId(), StatusAnaliseImagem.FALHOU);
        assertThat(falhou.getAnaliseJson()).isNull();

        transactionTemplate.executeWithoutResult(status ->
                eventPublisher.publishEvent(new ImagemEnviadaEvent(imagem.getId())));
        assertThat(aguardar(imagem.getId(), StatusAnaliseImagem.CONCLUIDA).getAnaliseJson())
                .isEqualTo(resultadoJson("uploads/retry.jpg"));
    }

    @Test
    void naoDuplicaChamadaQuandoOEventoEPublicadoDuasVezes() throws Exception {
        CountDownLatch chamadaIniciada = new CountDownLatch(1);
        CountDownLatch liberarProvedor = new CountDownLatch(1);
        when(iaIntegrationService.analisarImagem(anyLong(), any())).thenAnswer(invocacao -> {
            chamadaIniciada.countDown();
            assertThat(liberarProvedor.await(5, TimeUnit.SECONDS)).isTrue();
            return resultadoJson(invocacao.getArgument(1, EvidenciaAnaliseIa.class).storagePath());
        });
        ImagemVistoria imagem = criarImagem("uploads/duplicado.jpg");

        transactionTemplate.executeWithoutResult(status ->
                eventPublisher.publishEvent(new ImagemEnviadaEvent(imagem.getId())));
        transactionTemplate.executeWithoutResult(status ->
                eventPublisher.publishEvent(new ImagemEnviadaEvent(imagem.getId())));

        assertThat(chamadaIniciada.await(5, TimeUnit.SECONDS)).isTrue();
        verify(iaIntegrationService, timeout(1000).times(1)).analisarImagem(anyLong(), any());
        liberarProvedor.countDown();
        assertThat(aguardar(imagem.getId(), StatusAnaliseImagem.CONCLUIDA).getAnaliseJson())
                .isEqualTo(resultadoJson("uploads/duplicado.jpg"));
    }

    @Test
    void drenoPeriodicoNaoReprocessaImagemProcessandoAtiva() throws Exception {
        CountDownLatch chamadaIniciada = new CountDownLatch(1);
        CountDownLatch liberarProvedor = new CountDownLatch(1);
        ImagemVistoria imagem = criarImagem("uploads/processando-ativo.jpg");
        when(iaIntegrationService.analisarImagem(anyLong(), any())).thenAnswer(invocacao -> {
            EvidenciaAnaliseIa evidencia = invocacao.getArgument(1, EvidenciaAnaliseIa.class);
            if (evidencia.imagemId().equals(imagem.getId())) {
                chamadaIniciada.countDown();
                assertThat(liberarProvedor.await(5, TimeUnit.SECONDS)).isTrue();
            }
            return resultadoJson(invocacao.getArgument(1, EvidenciaAnaliseIa.class).storagePath());
        });

        transactionTemplate.executeWithoutResult(status ->
                eventPublisher.publishEvent(new ImagemEnviadaEvent(imagem.getId())));

        assertThat(chamadaIniciada.await(5, TimeUnit.SECONDS)).isTrue();
        assertThat(aguardar(imagem.getId(), StatusAnaliseImagem.PROCESSANDO)
                .getStatusAnalise()).isEqualTo(StatusAnaliseImagem.PROCESSANDO);
        analysisRecovery.agendarRecuperacaoPeriodica();
        liberarProvedor.countDown();

        assertThat(aguardar(imagem.getId(), StatusAnaliseImagem.CONCLUIDA).getAnaliseJson())
                .isEqualTo(resultadoJson("uploads/processando-ativo.jpg"));
        ArgumentCaptor<EvidenciaAnaliseIa> evidencia = ArgumentCaptor.forClass(EvidenciaAnaliseIa.class);
        verify(iaIntegrationService, timeout(5000).atLeastOnce()).analisarImagem(anyLong(), evidencia.capture());
        assertThat(evidencia.getAllValues().stream()
                .filter(item -> item.imagemId().equals(imagem.getId())))
                .hasSize(1);
    }

    @Test
    void recuperaImagemQueFicouProcessandoAntesDoReinicio() {
        when(iaIntegrationService.analisarImagem(anyLong(), any())).thenAnswer(invocacao -> resultadoJson(
                        invocacao.getArgument(1, EvidenciaAnaliseIa.class).storagePath()));
        ImagemVistoria imagem = criarImagem("uploads/reinicio.jpg");
        transactionTemplate.executeWithoutResult(status -> {
            ImagemVistoria atual = imagemRepository.findById(imagem.getId()).orElseThrow();
            atual.marcarProcessando();
            imagemRepository.saveAndFlush(atual);
        });

        analysisRecovery.onApplicationReady();

        assertThat(aguardar(imagem.getId(), StatusAnaliseImagem.CONCLUIDA).getAnaliseJson())
                .isEqualTo(resultadoJson("uploads/reinicio.jpg"));
        ArgumentCaptor<EvidenciaAnaliseIa> evidencia = ArgumentCaptor.forClass(EvidenciaAnaliseIa.class);
        verify(iaIntegrationService, timeout(5000).atLeastOnce()).analisarImagem(anyLong(), evidencia.capture());
        assertThat(evidencia.getAllValues().stream()
                .filter(item -> item.imagemId().equals(imagem.getId())))
                .hasSize(1);
    }

    @Test
    void recuperaImagemPendenteQuandoEventoPosCommitFoiPerdido() {
        when(iaIntegrationService.analisarImagem(anyLong(), any())).thenAnswer(invocacao -> resultadoJson(
                        invocacao.getArgument(1, EvidenciaAnaliseIa.class).storagePath()));
        ImagemVistoria imagem = criarImagem("uploads/evento-perdido.jpg");

        analysisRecovery.recuperarAnalisesInterrompidas();

        assertThat(aguardar(imagem.getId(), StatusAnaliseImagem.CONCLUIDA).getAnaliseJson())
                .isEqualTo(resultadoJson("uploads/evento-perdido.jpg"));
        ArgumentCaptor<EvidenciaAnaliseIa> evidencia = ArgumentCaptor.forClass(EvidenciaAnaliseIa.class);
        verify(iaIntegrationService, timeout(5000).atLeastOnce()).analisarImagem(anyLong(), evidencia.capture());
        assertThat(evidencia.getAllValues().stream()
                .filter(item -> item.imagemId().equals(imagem.getId())))
                .hasSize(1);
    }

    @Test
    void drenaPendenciasAcimaDoLimiteEmLotesSubsequentes() {
        when(iaIntegrationService.analisarImagem(anyLong(), any())).thenAnswer(invocacao -> resultadoJson(
                        invocacao.getArgument(1, EvidenciaAnaliseIa.class).storagePath()));
        List<ImagemVistoria> imagens = criarImagensPendentes(101);
        List<Long> ids = imagens.stream().map(ImagemVistoria::getId).toList();

        analysisRecovery.recuperarAnalisesInterrompidas();

        assertThat(contarStatus(ids, StatusAnaliseImagem.PENDENTE)).isPositive();
        analysisRecovery.agendarRecuperacaoPeriodica();
        aguardarTodas(ids, StatusAnaliseImagem.CONCLUIDA);

        ArgumentCaptor<EvidenciaAnaliseIa> evidencia = ArgumentCaptor.forClass(EvidenciaAnaliseIa.class);
        verify(iaIntegrationService, timeout(5000).atLeastOnce()).analisarImagem(anyLong(), evidencia.capture());
        assertThat(evidencia.getAllValues().stream()
                .filter(item -> ids.contains(item.imagemId())))
                .hasSize(101);
    }

    private ImagemVistoria criarImagem(String path) {
        return transactionTemplate.execute(status -> {
            Usuario usuario = usuarioRepository.saveAndFlush(
                    new Usuario("Cliente IT " + path, path + "@example.com", "hash", PerfilEnum.ROLE_CLIENTE));
            Vistoria vistoria = new Vistoria();
            vistoria.setCliente(usuario);
            vistoria.setStatus(VistoriaStatus.EM_RASCUNHO);
            AmbienteVistoria ambiente = AmbienteVistoria.criar(TipoAmbiente.SALA, "Sala", 0);
            vistoria.configurarRoteiro(TipoImovel.APARTAMENTO, List.of(ambiente));
            vistoriaRepository.saveAndFlush(vistoria);
            ImagemVistoria imagem = new ImagemVistoria(
                    vistoria, ambiente, CategoriaEvidencia.VISAO_GERAL, path, LocalDateTime.now());
            vistoria.getImagens().add(imagem);
            return imagemRepository.saveAndFlush(imagem);
        });
    }

    private List<ImagemVistoria> criarImagensPendentes(int quantidade) {
        return transactionTemplate.execute(status -> {
            Usuario usuario = usuarioRepository.saveAndFlush(
                    new Usuario("Cliente lote", "lote-" + quantidade + "@example.com", "hash", PerfilEnum.ROLE_CLIENTE));
            Vistoria vistoria = new Vistoria();
            vistoria.setCliente(usuario);
            vistoria.setStatus(VistoriaStatus.EM_RASCUNHO);
            AmbienteVistoria ambiente = AmbienteVistoria.criar(TipoAmbiente.SALA, "Sala", 0);
            vistoria.configurarRoteiro(TipoImovel.APARTAMENTO, List.of(ambiente));
            vistoriaRepository.saveAndFlush(vistoria);
            List<ImagemVistoria> imagens = new ArrayList<>();
            for (int indice = 0; indice < quantidade; indice++) {
                String path = "uploads/lote-" + indice + ".jpg";
                ImagemVistoria imagem = new ImagemVistoria(
                        vistoria, ambiente, CategoriaEvidencia.VISAO_GERAL, path, LocalDateTime.now());
                vistoria.getImagens().add(imagem);
                imagens.add(imagem);
            }
            return imagemRepository.saveAllAndFlush(imagens);
        });
    }

    private ImagemVistoria aguardar(Long id, StatusAnaliseImagem esperado) {
        long limite = System.nanoTime() + TimeUnit.SECONDS.toNanos(5);
        ImagemVistoria atual;
        do {
            entityManager.clear();
            atual = imagemRepository.findById(id).orElseThrow();
            if (atual.getStatusAnalise() == esperado) return atual;
            Thread.yield();
        } while (System.nanoTime() < limite);
        assertThat(atual.getStatusAnalise())
                .as("estado persistido da imagem %s após aguardar %s", id, esperado)
                .isEqualTo(esperado);
        return atual;
    }

    private long contarStatus(List<Long> ids, StatusAnaliseImagem status) {
        entityManager.clear();
        return imagemRepository.findAllById(ids).stream()
                .filter(imagem -> imagem.getStatusAnalise() == status)
                .count();
    }

    private void aguardarTodas(List<Long> ids, StatusAnaliseImagem esperado) {
        long limite = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
        while (System.nanoTime() < limite && contarStatus(ids, esperado) < ids.size()) {
            Thread.yield();
        }
        assertThat(contarStatus(ids, esperado)).isEqualTo(ids.size());
    }

    private String resultadoJson(String storagePath) {
        return "{\"storagePath\":\"" + storagePath + "\",\"qualidade\":\"SUFICIENTE\","
                + "\"resumo\":\"ok\",\"limitacoes\":[],\"orientacaoNovaCaptura\":null,\"achados\":[],"
                + "\"respostaConversa\":null,\"elementosVisiveis\":[],\"versaoPrompt\":null,\"modelo\":null}";
    }
}
