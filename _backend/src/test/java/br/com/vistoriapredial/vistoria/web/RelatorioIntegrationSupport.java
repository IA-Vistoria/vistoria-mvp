package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.storage.StorageService;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.vistoria.application.IaIntegrationService;
import br.com.vistoriapredial.vistoria.application.VistoriaService;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoria;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory.ObservacaoAchado;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory.ObservacaoImagem;
import br.com.vistoriapredial.vistoria.application.ia.*;
import br.com.vistoriapredial.vistoria.domain.*;
import br.com.vistoriapredial.vistoria.persistence.VistoriaRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.support.TransactionTemplate;

import javax.imageio.ImageIO;
import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.util.List;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.BooleanSupplier;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:relatorio-fase4;MODE=Oracle;DB_CLOSE_DELAY=-1")
@AutoConfigureMockMvc
@Import(RelatorioIntegrationSupport.ProviderConfiguration.class)
abstract class RelatorioIntegrationSupport extends VistoriaIntegrationSupport {
    static final Path UPLOADS = tempUploads();
    @Autowired StorageService storage;
    @Autowired VistoriaService service;
    @Autowired ControlledIa ia;
    final List<Long> fixtureIds = new ArrayList<>();

    @DynamicPropertySource static void properties(DynamicPropertyRegistry registry) {
        registry.add("storage.upload-dir", UPLOADS::toString);
    }
    static Path tempUploads() {
        try { return Files.createTempDirectory("vistoria-fase4-"); }
        catch (Exception e) { throw new IllegalStateException(e); }
    }
    @Override JsonNode create(Usuario owner) throws Exception {
        JsonNode v = super.create(owner); fixtureIds.add(v.get("id").longValue()); return v;
    }
    @AfterEach void releaseProvider() { ia.releaseAll(); ia.restaurarComparador(); }
    byte[] photo() throws Exception {
        var image = new BufferedImage(300, 500, BufferedImage.TYPE_INT_RGB);
        var g = image.createGraphics(); g.setColor(new Color(210, 225, 235)); g.fillRect(0, 0, 300, 500);
        g.setColor(new Color(230, 120, 20)); g.fillRect(125, 20, 50, 30); g.dispose();
        var out = new ByteArrayOutputStream(); ImageIO.write(image, "png", out); return out.toByteArray();
    }
    long seedImage(JsonNode v, int room, CategoriaEvidencia category) throws Exception {
        long id = v.get("id").longValue();
        String path = storage.store(new MockMultipartFile("file", "photo.png", "image/png", photo()), UUID.randomUUID()+".png");
        mutate(id, stored -> stored.getImagens().add(new ImagemVistoria(stored,
                stored.getAmbientes().get(room), category, path, LocalDateTime.now())));
        return inspections.findById(id).orElseThrow().getImagens().stream()
                .filter(i -> i.getUrl().equals(path)).findFirst().orElseThrow().getId();
    }
    ResultActions command(Usuario owner, long id, String command) throws Exception {
        return mvc.perform(post("/api/vistorias/"+id+"/"+command).header("Authorization", bearer(owner)));
    }
    ResultActions submit(Usuario owner, long id, boolean partial) throws Exception {
        return mvc.perform(post("/api/vistorias/"+id+"/submeter").param("permitirParcial", Boolean.toString(partial))
                .header("Authorization", bearer(owner)));
    }
    JsonNode analyzed(Usuario owner) throws Exception {
        var v = create(owner); long id=v.get("id").longValue(); seedImage(v,0,CategoriaEvidencia.VISAO_GERAL);
        submit(owner,id,true).andExpect(status().isAccepted());
        await(() -> inspections.findById(id).orElseThrow().getStatus()==VistoriaStatus.REVISAO_PENDENTE);
        return json(read(owner,id).andExpect(status().isOk()));
    }
    // A formalização exige manifestação em todo apontamento (FORM-01).
    void reviewAll(Usuario owner, long id) throws Exception {
        JsonNode v = json(read(owner, id).andExpect(status().isOk()));
        for (JsonNode imagem : v.path("analiseIa").path("imagens")) {
            for (JsonNode achado : imagem.path("achados")) {
                mvc.perform(put("/api/vistorias/"+id+"/revisao").header("Authorization", bearer(owner))
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of(
                                "imagemId", imagem.get("imagemId").longValue(),
                                "indiceAchado", achado.get("indice").intValue(),
                                "decisao", "CONCORDO"))))
                        .andExpect(status().isOk());
            }
        }
    }
    void await(BooleanSupplier condition) {
        org.awaitility.Awaitility.await().atMost(java.time.Duration.ofSeconds(12)).until(condition::getAsBoolean);
    }
    List<Integer> concurrent(Usuario owner, long id, String command) throws Exception {
        return concurrent(id, () -> command(owner,id,command).andReturn().getResponse().getStatus());
    }
    List<Integer> concurrent(long id, Callable<Integer> request) throws Exception {
        var barrier = new CyclicBarrier(2);
        try (var executor = Executors.newFixedThreadPool(2)) {
            Callable<Integer> attempt = () -> new TransactionTemplate(transactions).execute(tx -> {
                inspections.findById(id).orElseThrow(); // ambas transações observam a mesma versão antes do comando HTTP
                try {
                    barrier.await(5, TimeUnit.SECONDS);
                    int httpStatus = request.call();
                    if (httpStatus >= 400) tx.setRollbackOnly();
                    return httpStatus;
                } catch (Exception e) { throw new IllegalStateException(e); }
            });
            var first=executor.submit(attempt); var second=executor.submit(attempt);
            return List.of(first.get(15,TimeUnit.SECONDS), second.get(15,TimeUnit.SECONDS));
        }
    }
    @TestConfiguration static class ProviderConfiguration {
        @Bean @Primary ControlledIa controlledIa(ObjectMapper mapper, VistoriaRepository inspections, StorageService storage) {
            return new ControlledIa(mapper,inspections,storage);
        }
    }
    static class ControlledIa implements IaIntegrationService {
        final ObjectMapper mapper; final VistoriaRepository inspections; final StorageService storage;
        final Map<Long,AtomicInteger> calls = new ConcurrentHashMap<>();
        final Map<Long,CountDownLatch> gates = new ConcurrentHashMap<>();
        final Map<Long,VistoriaStatus> observedStatus = new ConcurrentHashMap<>();
        ControlledIa(ObjectMapper mapper,VistoriaRepository inspections,StorageService storage) {
            this.mapper=mapper;this.inspections=inspections;this.storage=storage;
        }
        void block(long id) { gates.put(id,new CountDownLatch(1)); }
        void release(long id) { var latch=gates.get(id); if(latch!=null)latch.countDown(); }
        void releaseAll() { gates.values().forEach(CountDownLatch::countDown); comparacaoGates.values().forEach(CountDownLatch::countDown); }
        int calls(long id) { return calls.getOrDefault(id,new AtomicInteger()).get(); }
        @Override public String analisar(SolicitacaoAnaliseIa request) { throw new AssertionError("análise incremental exigida"); }
        @Override public String analisarImagem(Long id,EvidenciaAnaliseIa evidence) {
            observedStatus.put(id,inspections.findById(id).orElseThrow().getStatus());
            calls.computeIfAbsent(id,k->new AtomicInteger()).incrementAndGet();
            assertThat(storage.load(evidence.storagePath()).length()).isPositive();
            var gate=gates.get(id);
            try {
                if(gate!=null && !gate.await(12,TimeUnit.SECONDS))throw new IllegalStateException("deadline fixture");
                return mapper.writeValueAsString(new ObservacaoImagem(evidence.storagePath(),
                        AnaliseVistoria.QualidadeEvidencia.SUFICIENTE,"Fissura visível na sala",List.of("Avaliação somente visual"),null,
                        List.of(new ObservacaoAchado("Superfície","parede","FISSURA_APARENTE","Linha fina no revestimento",
                                "Traço laranja no topo","Requer acompanhamento",AnaliseVistoria.GravidadeAchado.MEDIA,
                                AnaliseVistoria.ConfiancaAchado.ALTA,"Solicitar avaliação presencial","Topo da parede",null,
                                new AnaliseVistoria.AreaMarcada(125.0/300,20.0/500,50.0/300,30.0/500),
                                "FISSURA",
                                "A fissura parece recente?",
                                List.of(
                                        new AnaliseVistoriaDocumentFactory.OpcaoResposta("Sim, recente", "CONCORDO", "Fissura recente."),
                                        new AnaliseVistoriaDocumentFactory.OpcaoResposta("Não", "CONTESTO", "Já existia.")
                                )))));
            } catch(InterruptedException e) { Thread.currentThread().interrupt();throw new IllegalStateException(e); }
              catch(com.fasterxml.jackson.core.JsonProcessingException e) { throw new IllegalStateException(e); }
        }
        @Override public boolean suportaComparacao(){return true;}
        // Comparação controlável: contagem por complemento, portão para segurar a resposta e comportamento substituível.
        final Map<UUID,AtomicInteger> comparacoes = new ConcurrentHashMap<>();
        final Map<UUID,CountDownLatch> comparacaoGates = new ConcurrentHashMap<>();
        final Map<UUID,CountDownLatch> comparacaoIniciada = new ConcurrentHashMap<>();
        volatile java.util.function.Function<SolicitacaoComparacaoIa,ResultadoComparacaoIa> comparador = this::comparacaoPadrao;
        final java.util.concurrent.atomic.AtomicBoolean portaoArmado = new java.util.concurrent.atomic.AtomicBoolean();
        void armarPortaoProximaComparacao() { portaoArmado.set(true); }
        void liberarComparacao(UUID id) { var latch=comparacaoGates.get(id); if(latch!=null)latch.countDown(); }
        boolean aguardarInicioComparacao(UUID id) throws InterruptedException {
            return comparacaoIniciada.computeIfAbsent(id,k->new CountDownLatch(1)).await(12,TimeUnit.SECONDS);
        }
        int comparacoes(UUID id) { return comparacoes.getOrDefault(id,new AtomicInteger()).get(); }
        void restaurarComparador() { comparador = this::comparacaoPadrao; comparacoes.clear(); portaoArmado.set(false); }
        ResultadoComparacaoIa comparacaoPadrao(SolicitacaoComparacaoIa s) {
            var achado = s.achadoOriginal();
            var observacao = new ObservacaoImagem(s.detalhe().storagePath(), AnaliseVistoria.QualidadeEvidencia.SUFICIENTE,
                    "Detalhe aproximado da fissura", List.of(), null, List.of(achado));
            return new ResultadoComparacaoIa(s.complementoId(), s.origem(), observacao, CorrespondenciaRegiao.MESMA_REGIAO,
                    ResultadoComparacao.REFORCA_INDICIO, List.of(0), List.of(), "fixture-fase4", "cmp-v1");
        }
        @Override public ResultadoComparacaoIa comparar(SolicitacaoComparacaoIa s) {
            comparacoes.computeIfAbsent(s.complementoId(),k->new AtomicInteger()).incrementAndGet();
            var aplicar=comparador; // o comportamento vigente quando a chamada começou
            if(portaoArmado.getAndSet(false))comparacaoGates.put(s.complementoId(),new CountDownLatch(1));
            var gate=comparacaoGates.get(s.complementoId());
            comparacaoIniciada.computeIfAbsent(s.complementoId(),k->new CountDownLatch(1)).countDown();
            try {
                if(gate!=null && !gate.await(12,TimeUnit.SECONDS))throw new IllegalStateException("deadline fixture");
            } catch(InterruptedException e) { Thread.currentThread().interrupt();throw new IllegalStateException(e); }
            return aplicar.apply(s);
        }
        @Override public String provedor(){return "fixture-local";}
        @Override public String modelo(){return "fixture-fase4";}
        @Override public String versaoPrompt(){return "v2";}
    }
}
