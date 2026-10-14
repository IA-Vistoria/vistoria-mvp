package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.vistoria.application.VistoriaService;
import br.com.vistoriapredial.vistoria.application.command.RegistrarEvidenciaCommand;
import br.com.vistoriapredial.vistoria.domain.*;
import br.com.vistoriapredial.vistoria.persistence.VistoriaRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.transaction.support.TransactionTemplate;

import java.nio.file.*;
import java.util.*;
import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "spring.datasource.url=jdbc:h2:mem:upload-vistoria;MODE=Oracle;DB_CLOSE_DELAY=-1")
@AutoConfigureMockMvc
class UploadVistoriaIntegrationTest extends FotosIntegrationSupport {
    @Autowired VistoriaService service;
    // Única falha de persistência injetada; demais operações delegam ao repository real.
    @SpyBean VistoriaRepository repository;
    @SpyBean br.com.vistoriapredial.storage.LocalStorageService localStorage;

    @ParameterizedTest @ValueSource(strings = {"image/jpeg", "image/png", "image/webp"})
    void multipartRealPersisteRelacaoCategoriaEBytes(String mime) throws Exception {
        var owner = user(); var v = create(owner); long id = v.get("id").longValue();
        long room = v.get("ambientes").get(0).get("id").longValue(); byte[] bytes = picture(mime);
        var response = upload(owner, id, room, "detalhe", "../../fora-de-upload.jpg", mime, bytes);
        assertThat(response.statusCode()).isEqualTo(200);
        var uploaded = mapper.readTree(response.body()).get("imagens").get(0);
        long imageId = uploaded.get("id").longValue();
        assertThat(uploaded.get("ambienteId").longValue()).isEqualTo(room);
        assertThat(uploaded.get("ambienteNome").asText()).isEqualTo("Sala");
        assertThat(uploaded.get("categoria").asText()).isEqualTo("DETALHE");
        assertThat(uploaded.get("protocoloItem").asText()).isEqualTo("SALA_DETALHE");
        assertThat(uploaded.get("dataUpload").asText()).isNotBlank();
        var stored = images.findById(imageId).orElseThrow();
        assertThat(stored.getVistoria().getId()).isEqualTo(id);
        assertThat(stored.getAmbiente().getId()).isEqualTo(room);
        assertThat(stored.getCategoria()).isEqualTo(CategoriaEvidencia.DETALHE);
        assertThat(stored.getProtocoloItem()).isEqualTo("SALA_DETALHE");
        String name = Path.of(stored.getUrl()).getFileName().toString();
        assertThat(name).startsWith(id + "_").doesNotContain("..", "fora-de-upload");
        assertThat(Files.readAllBytes(uploads.resolve(name))).isEqualTo(bytes);
        assertThat(uploads.resolve(name).normalize().getParent()).isEqualTo(uploads);
        await().atMost(Duration.ofSeconds(10)).untilAsserted(() ->
                assertThat(images.findById(imageId).orElseThrow().getStatusAnalise()).isEqualTo(StatusAnaliseImagem.CONCLUIDA));
        assertThat(mapper.readTree(images.findById(imageId).orElseThrow().getAnaliseJson()).get("storagePath").asText()).isEqualTo(stored.getUrl());
    }

    @Test
    void uploadDeDetalhePersisteElementoAlvoEEntregaAoContextoDaAnalise() throws Exception {
        var owner = user();
        var vistoria = create(owner);
        long id = vistoria.get("id").longValue();
        long ambienteId = vistoria.get("ambientes").get(0).get("id").longValue();
        var captor = org.mockito.ArgumentCaptor.forClass(br.com.vistoriapredial.vistoria.application.ia.EvidenciaAnaliseIa.class);

        var response = upload(owner, id, ambienteId, "DETALHE", "JANELA_ESQUADRIA",
                "janela.jpg", "image/jpeg", picture("image/jpeg"));

        assertThat(response.statusCode()).isEqualTo(200);
        var imagem = mapper.readTree(response.body()).get("imagens").get(0);
        assertThat(imagem.get("elementoAlvo").asText()).isEqualTo("JANELA_ESQUADRIA");
        await().atMost(Duration.ofSeconds(10)).untilAsserted(() ->
                verify(ia).analisarImagem(eq(id), captor.capture()));
        assertThat(captor.getValue()).hasFieldOrPropertyWithValue("elementoAlvo", "JANELA_ESQUADRIA");
    }
    @ParameterizedTest @ValueSource(strings = {"pngPixels", "pngWidth", "jpegPixels", "webpPixels", "metadataMissing"})
    void limiteDeDimensoesRetorna400SemStorageOuPersistencia(String scenario) throws Exception {
        var owner = user(); var v = create(owner);
        byte[] bytes; String mime;
        switch (scenario) {
            case "jpegPixels" -> { mime = "image/jpeg"; bytes = br.com.vistoriapredial.vistoria.application.ImageMetadataFixtures.jpegHeader(5001, 5000); }
            case "webpPixels" -> { mime = "image/webp"; bytes = br.com.vistoriapredial.vistoria.application.ImageMetadataFixtures.webpHeader(5001, 5000); }
            case "metadataMissing" -> { mime = "image/png"; bytes = new byte[]{(byte)137,80,78,71,13,10,26,10}; }
            default -> { mime = "image/png"; bytes = br.com.vistoriapredial.vistoria.application.ImageMetadataFixtures.pngHeader(scenario.equals("pngWidth") ? 10001 : 5001, scenario.equals("pngWidth") ? 1 : 5000); }
        }
        var files = storedFiles(); long count = images.count();
        var response = upload(owner, v.get("id").longValue(), v.get("ambientes").get(0).get("id").longValue(),
                "VISAO_GERAL", "metadata-fixture", mime, bytes);
        assertThat(response.statusCode()).isEqualTo(400);
        var problem = mapper.readTree(response.body()); assertThat(problem.get("status").intValue()).isEqualTo(400);
        if (!scenario.equals("metadataMissing")) assertThat(problem.get("detail").asText()).contains("25 megapixels");
        assertThat(images.count()).isEqualTo(count); assertThat(storedFiles()).isEqualTo(files);
    }
    @Test
    void aceitaExatamente7MiB() throws Exception {
        var owner = user(); var v = create(owner); byte[] bytes = Arrays.copyOf(picture("image/jpeg"), 7 * 1024 * 1024);
        var response = upload(owner, v.get("id").longValue(), v.get("ambientes").get(0).get("id").longValue(), "VISAO_GERAL", "limite.jpg", "image/jpeg", bytes);
        assertThat(response.statusCode()).isEqualTo(200);
        long imageId = mapper.readTree(response.body()).get("imagens").get(0).get("id").longValue();
        var stored = images.findById(imageId).orElseThrow();
        assertThat(Files.readAllBytes(uploads.resolve(Path.of(stored.getUrl()).getFileName()))).isEqualTo(bytes);
    }
    @ParameterizedTest @ValueSource(strings = {"vazio", "mimeFalso", "signature", "unsupported", "limiteMais1", "ambienteAlheio", "ambienteAusente", "ambienteInexistente", "categoriaAusente", "categoriaInvalida", "elementoAlvoInvalido"})
    void entradaInvalidaNaoGravaArquivoOuRegistro(String scenario) throws Exception {
        var owner = user(); var v = create(owner); long id = v.get("id").longValue();
        Long room = v.get("ambientes").get(0).get("id").longValue(); String category = "VISAO_GERAL"; String elementoAlvo = null; String mime = "image/jpeg"; byte[] bytes = picture(mime);
        switch (scenario) {
            case "vazio" -> bytes = new byte[0];
            case "mimeFalso" -> mime = "image/png";
            case "signature" -> bytes = "texto".getBytes(java.nio.charset.StandardCharsets.UTF_8);
            case "unsupported" -> mime = "image/gif";
            case "limiteMais1" -> bytes = Arrays.copyOf(bytes, 7 * 1024 * 1024 + 1);
            case "ambienteAlheio" -> room = create(user()).get("ambientes").get(0).get("id").longValue();
            case "ambienteAusente" -> room = null;
            case "ambienteInexistente" -> room = Long.MAX_VALUE;
            case "categoriaAusente" -> category = null;
            case "categoriaInvalida" -> category = "INVALIDA";
            case "elementoAlvoInvalido" -> elementoAlvo = "TANQUE";
        }
        var files = storedFiles(); long count = images.count();
        var response = upload(owner, id, room, category, elementoAlvo, "fixture.jpg", mime, bytes);
        assertThat(response.statusCode()).isEqualTo(422);
        assertThat(mapper.readTree(response.body()).get("status").intValue()).isEqualTo(422);
        assertThat(images.count()).isEqualTo(count);
        assertThat(storedFiles()).isEqualTo(files);
    }
    @ParameterizedTest @ValueSource(strings = {"outroDono", "estadoIndevido", "ausente"})
    void acessoEEstadoNaoGravam(String scenario) throws Exception {
        var owner = user(); var v = create(owner); long id = v.get("id").longValue();
        int expected = 403;
        if (scenario.equals("estadoIndevido")) { mutate(id, stored -> stored.setStatus(VistoriaStatus.AGUARDANDO_IA)); expected = 409; }
        if (scenario.equals("ausente")) { id = Long.MAX_VALUE; expected = 404; }
        var files = storedFiles(); long count = images.count();
        var response = upload(scenario.equals("outroDono") ? user() : owner, id,
                v.get("ambientes").get(0).get("id").longValue(), "VISAO_GERAL", "fixture.jpg", "image/jpeg", picture("image/jpeg"));
        assertThat(response.statusCode()).isEqualTo(expected);
        assertThat(images.count()).isEqualTo(count);
        assertThat(storedFiles()).isEqualTo(files);
    }
    @Test
    void repeticaoCriaDuasEvidenciasDistintasSemSobrescrever() throws Exception {
        var owner = user(); var v = create(owner); long id = v.get("id").longValue(); long room = v.get("ambientes").get(0).get("id").longValue();
        byte[] bytes = picture("image/jpeg");
        assertThat(upload(owner, id, room, "VISAO_GERAL", "fixture.jpg", "image/jpeg", bytes).statusCode()).isEqualTo(200);
        var second = upload(owner, id, room, "VISAO_GERAL", "fixture.jpg", "image/jpeg", bytes);
        assertThat(second.statusCode()).isEqualTo(200);
        var stored = inspections.findById(id).orElseThrow().getImagens();
        assertThat(stored).hasSize(2);
        assertThat(stored).extracting(ImagemVistoria::getUrl).doesNotHaveDuplicates();
        for (var image : stored) assertThat(Files.readAllBytes(uploads.resolve(Path.of(image.getUrl()).getFileName()))).isEqualTo(bytes);
    }
    @Test
    void uploadsConcorrentesPreservamRegistrosEArquivosCorrespondentes() throws Exception {
        var owner = user(); var v = create(owner); long id = v.get("id").longValue();
        long room = v.get("ambientes").get(0).get("id").longValue(); byte[] bytes = picture("image/jpeg");
        var ready = new java.util.concurrent.CountDownLatch(2);
        var start = new java.util.concurrent.CountDownLatch(1);
        var files = storedFiles();
        var statuses = new ArrayList<Integer>();
        try (var pool = java.util.concurrent.Executors.newFixedThreadPool(2)) {
            var futures = new ArrayList<java.util.concurrent.Future<Integer>>();
            for (int i = 0; i < 2; i++) futures.add(pool.submit(() -> {
                ready.countDown();
                if (!start.await(10, java.util.concurrent.TimeUnit.SECONDS)) throw new IllegalStateException("deadline");
                return upload(owner, id, room, "VISAO_GERAL", "fixture.jpg", "image/jpeg", bytes).statusCode();
            }));
            assertThat(ready.await(10, java.util.concurrent.TimeUnit.SECONDS)).isTrue(); start.countDown();
            for (var future : futures) statuses.add(future.get(15, java.util.concurrent.TimeUnit.SECONDS));
        }
        assertThat(statuses).allMatch(code -> code == 200 || code == 409).contains(200);
        var stored = inspections.findById(id).orElseThrow().getImagens();
        assertThat(stored).hasSize((int) statuses.stream().filter(code -> code == 200).count());
        var newFiles = new HashSet<>(storedFiles()); newFiles.removeAll(files);
        assertThat(newFiles).hasSize(stored.size());
        for (var image : stored) assertThat(Files.readAllBytes(uploads.resolve(Path.of(image.getUrl()).getFileName()))).isEqualTo(bytes);
    }
    @Test
    void segundoUploadNaoSobrescreveAnaliseConcluidaDuranteArmazenamento() throws Exception {
        var owner = user(); var v = create(owner); long id = v.get("id").longValue();
        long room = v.get("ambientes").get(0).get("id").longValue(); byte[] bytes = picture("image/jpeg");
        var iaStarted = new java.util.concurrent.CountDownLatch(1);
        var releaseIa = new java.util.concurrent.CountDownLatch(1);
        var storageStarted = new java.util.concurrent.CountDownLatch(1);
        var releaseStorage = new java.util.concurrent.CountDownLatch(1);
        var firstCall = new java.util.concurrent.atomic.AtomicBoolean(true);
        doAnswer(invocation -> {
            if (firstCall.getAndSet(false)) {
                iaStarted.countDown();
                if (!releaseIa.await(10, java.util.concurrent.TimeUnit.SECONDS)) throw new IllegalStateException("deadline IA");
            }
            return observation(invocation.getArgument(1));
        }).when(ia).analisarImagem(any(), any());
        try (var pool = java.util.concurrent.Executors.newSingleThreadExecutor()) {
            try {
                var first = upload(owner, id, room, "VISAO_GERAL", "primeira.jpg", "image/jpeg", bytes);
                assertThat(first.statusCode()).isEqualTo(200);
                long firstId = mapper.readTree(first.body()).get("imagens").get(0).get("id").longValue();
                assertThat(iaStarted.await(10, java.util.concurrent.TimeUnit.SECONDS)).isTrue();
                doAnswer(invocation -> {
                    storageStarted.countDown();
                    if (!releaseStorage.await(10, java.util.concurrent.TimeUnit.SECONDS)) throw new IllegalStateException("deadline storage");
                    return invocation.callRealMethod();
                }).when(localStorage).store(any(), anyString());
                var second = pool.submit(() -> upload(owner, id, room, "DETALHE", "segunda.jpg", "image/jpeg", bytes));
                assertThat(storageStarted.await(10, java.util.concurrent.TimeUnit.SECONDS)).isTrue();
                releaseIa.countDown();
                await().atMost(Duration.ofSeconds(10)).untilAsserted(() ->
                        assertThat(images.findById(firstId).orElseThrow().getStatusAnalise()).isEqualTo(StatusAnaliseImagem.CONCLUIDA));
                String original = images.findById(firstId).orElseThrow().getAnaliseJson();
                assertThat(original).isNotBlank();
                releaseStorage.countDown();
                assertThat(second.get(15, java.util.concurrent.TimeUnit.SECONDS).statusCode()).isEqualTo(200);
                finishAsyncBeforeCleanup();
                assertThat(images.findById(firstId).orElseThrow().getStatusAnalise()).isEqualTo(StatusAnaliseImagem.CONCLUIDA);
                assertThat(images.findById(firstId).orElseThrow().getAnaliseJson()).isEqualTo(original);
                assertThat(inspections.findById(id).orElseThrow().getImagens()).hasSize(2);
            } finally {
                releaseIa.countDown(); releaseStorage.countDown();
            }
        }
    }
    @Test
    void falhaRealDeIoNaoPersisteRegistro() throws Exception {
        var owner = user(); var v = create(owner); long id = v.get("id").longValue();
        long count = images.count(); var files = storedFiles();
        Path moved = uploads.resolveSibling(uploads.getFileName() + "-recuperavel");
        Files.move(uploads, moved);
        try {
            var response = upload(owner, id, v.get("ambientes").get(0).get("id").longValue(), "VISAO_GERAL", "fixture.jpg", "image/jpeg", picture("image/jpeg"));
            assertThat(response.statusCode()).isEqualTo(500);
            assertThat(mapper.readTree(response.body()).get("detail").asText()).isEqualTo("Não foi possível acessar o armazenamento da evidência.");
            assertThat(new String(response.body(), java.nio.charset.StandardCharsets.UTF_8)).doesNotContain(uploads.toString(), "fixture.jpg", "NoSuchFileException");
            assertThat(images.count()).isEqualTo(count);
            assertThat(inspections.findById(id).orElseThrow().getImagens()).isEmpty();
        } finally {
            Files.move(moved, uploads);
        }
        assertThat(storedFiles()).isEqualTo(files);
    }
    @Test
    void falhaNoFlushCompensaArquivoESemRegistro() throws Exception {
        var owner = user(); var v = create(owner); long id = v.get("id").longValue();
        var files = storedFiles(); long count = images.count();
        doThrow(new DataIntegrityViolationException("falha pontual de banco na fixture")).when(repository).saveAndFlush(any());
        var response = upload(owner, id, v.get("ambientes").get(0).get("id").longValue(), "VISAO_GERAL", "fixture.jpg", "image/jpeg", picture("image/jpeg"));
        assertThat(response.statusCode()).isEqualTo(500);
        assertThat(images.count()).isEqualTo(count);
        assertThat(storedFiles()).isEqualTo(files);
        assertThat(inspections.findById(id).orElseThrow().getImagens()).isEmpty();
        verify(ia, never()).analisarImagem(any(), any());
    }
    @Test
    void rollbackRealAposFlushCompensaArquivoENaoDisparaIa() throws Exception {
        var owner = user(); var v = create(owner); long id = v.get("id").longValue();
        var files = storedFiles(); long count = images.count();
        var file = new MockMultipartFile("file", "fixture.jpg", "image/jpeg", picture("image/jpeg"));
        new TransactionTemplate(transactions).executeWithoutResult(tx -> {
            service.uploadImagem(id, owner, new RegistrarEvidenciaCommand(v.get("ambientes").get(0).get("id").longValue(), "VISAO_GERAL"), file);
            assertThat(images.count()).isEqualTo(count + 1);
            tx.setRollbackOnly();
        });
        assertThat(images.count()).isEqualTo(count);
        assertThat(inspections.findById(id).orElseThrow().getImagens()).isEmpty();
        assertThat(storedFiles()).isEqualTo(files);
        verify(ia, never()).analisarImagem(any(), any());
    }

    @Test
    void uploadAcimaDoLimitePorAmbienteRetorna422() throws Exception {
        var owner = user(); var v = create(owner); long id = v.get("id").longValue();
        long room = v.get("ambientes").get(0).get("id").longValue();
        mutate(id, vistoria -> {
            var ambiente = vistoria.getAmbientes().stream().filter(a -> a.getId().equals(room)).findFirst().orElseThrow();
            for (int i = 0; i < 30; i++) {
                var img = new ImagemVistoria(vistoria, ambiente, CategoriaEvidencia.DETALHE, "uploads/" + id + "_" + i + ".jpg", java.time.LocalDateTime.now());
                images.save(img);
            }
        });
        var response = upload(owner, id, room, "DETALHE", "excesso.jpg", "image/jpeg", picture("image/jpeg"));
        assertThat(response.statusCode()).isEqualTo(422);
        var json = mapper.readTree(response.body());
        assertThat(json.get("type").asText()).isEqualTo("urn:vistoria:problem:quota-exceeded");
    }

    @Test
    void uploadAcimaDoLimiteGlobalDaVistoriaRetorna422() throws Exception {
        var owner = user(); var v = create(owner); long id = v.get("id").longValue();
        long room1 = v.get("ambientes").get(0).get("id").longValue();
        long room2 = v.get("ambientes").get(1).get("id").longValue();
        mutate(id, vistoria -> {
            var a1 = vistoria.getAmbientes().stream().filter(a -> a.getId().equals(room1)).findFirst().orElseThrow();
            var a2 = vistoria.getAmbientes().stream().filter(a -> a.getId().equals(room2)).findFirst().orElseThrow();
            for (int i = 0; i < 20; i++) {
                images.save(new ImagemVistoria(vistoria, a1, CategoriaEvidencia.DETALHE, "uploads/" + id + "_a1_" + i + ".jpg", java.time.LocalDateTime.now()));
            }
            for (int i = 0; i < 20; i++) {
                images.save(new ImagemVistoria(vistoria, a2, CategoriaEvidencia.DETALHE, "uploads/" + id + "_a2_" + i + ".jpg", java.time.LocalDateTime.now()));
            }
            for (int i = 40; i < 120; i++) {
                images.save(new ImagemVistoria(vistoria, "uploads/" + id + "_leg_" + i + ".jpg", "ITEM_" + i, java.time.LocalDateTime.now()));
            }
        });
        var response = upload(owner, id, room1, "DETALHE", "excesso_global.jpg", "image/jpeg", picture("image/jpeg"));
        assertThat(response.statusCode()).isEqualTo(422);
        var json = mapper.readTree(response.body());
        assertThat(json.get("type").asText()).isEqualTo("urn:vistoria:problem:quota-exceeded");
    }
}

