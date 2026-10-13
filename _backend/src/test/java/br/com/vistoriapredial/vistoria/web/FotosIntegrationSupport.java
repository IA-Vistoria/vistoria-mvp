package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.vistoria.application.IaIntegrationService;
import br.com.vistoriapredial.vistoria.application.ia.EvidenciaAnaliseIa;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoria;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory.ObservacaoImagem;
import br.com.vistoriapredial.vistoria.persistence.ImagemVistoriaRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.time.Duration;
import java.util.*;

import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

abstract class FotosIntegrationSupport extends VistoriaIntegrationSupport {
    @TempDir static Path uploads;
    @LocalServerPort int port;
    @Autowired ImagemVistoriaRepository images;
    @Autowired @Qualifier("analysisExecutor") ThreadPoolTaskExecutor executor;
    @MockBean IaIntegrationService ia;
    @DynamicPropertySource
    static void storage(DynamicPropertyRegistry registry) {
        registry.add("storage.upload-dir", () -> uploads.toString());
    }
    @BeforeEach
    void configureIa() {
        when(ia.versaoPrompt()).thenReturn("mock-prompt-v4");
        when(ia.modelo()).thenReturn("mock-model-test");
        when(ia.analisarImagem(any(), any())).thenAnswer(invocation -> observation(invocation.getArgument(1)));
    }
    String observation(EvidenciaAnaliseIa evidence) throws Exception {
        return mapper.writeValueAsString(new ObservacaoImagem(evidence.storagePath(),
                AnaliseVistoria.QualidadeEvidencia.SUFICIENTE, "Ambiente visível", List.of(), null, List.of()));
    }
    @AfterEach
    void finishAsyncBeforeCleanup() {
        await().atMost(Duration.ofSeconds(15)).until(() -> executor.getActiveCount() == 0
                && executor.getThreadPoolExecutor().getQueue().isEmpty());
    }
    byte[] picture(String mime) throws Exception {
        if (mime.equals("image/webp")) return Base64.getDecoder().decode("UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA");
        var out = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(2, 2, BufferedImage.TYPE_INT_RGB), mime.equals("image/png") ? "png" : "jpg", out);
        return out.toByteArray();
    }
    HttpResponse<byte[]> upload(Usuario owner, long id, Long room, String category, String name, String mime, byte[] bytes) throws Exception {
        return upload(owner, id, room, category, null, name, mime, bytes);
    }
    HttpResponse<byte[]> upload(Usuario owner, long id, Long room, String category, String elementoAlvo,
            String name, String mime, byte[] bytes) throws Exception {
        String boundary = "fixture-" + UUID.randomUUID();
        var body = new ByteArrayOutputStream();
        if (room != null) field(body, boundary, "ambienteId", room.toString());
        if (category != null) field(body, boundary, "categoria", category);
        if (elementoAlvo != null) field(body, boundary, "elementoAlvo", elementoAlvo);
        body.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"" + name
                + "\"\r\nContent-Type: " + mime + "\r\n\r\n").getBytes(StandardCharsets.UTF_8));
        body.write(bytes); body.write(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/vistorias/" + id + "/imagens"))
                .timeout(Duration.ofSeconds(15)).header("Authorization", bearer(owner))
                .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                .POST(HttpRequest.BodyPublishers.ofByteArray(body.toByteArray())).build();
        try (var client = HttpClient.newHttpClient()) {
            return client.send(request, HttpResponse.BodyHandlers.ofByteArray());
        }
    }
    HttpResponse<byte[]> httpGet(Usuario owner, String path) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).timeout(Duration.ofSeconds(15));
        if (owner != null) request.header("Authorization", bearer(owner));
        try (var client = HttpClient.newHttpClient()) {
            return client.send(request.GET().build(), HttpResponse.BodyHandlers.ofByteArray());
        }
    }
    HttpResponse<byte[]> httpPost(Usuario owner, String path) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).timeout(Duration.ofSeconds(15));
        if (owner != null) request.header("Authorization", bearer(owner));
        try (var client = HttpClient.newHttpClient()) {
            return client.send(request.POST(HttpRequest.BodyPublishers.noBody()).build(), HttpResponse.BodyHandlers.ofByteArray());
        }
    }
    void field(ByteArrayOutputStream body, String boundary, String name, String value) throws Exception {
        body.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"" + name + "\"\r\n\r\n" + value + "\r\n")
                .getBytes(StandardCharsets.UTF_8));
    }
    Set<Path> storedFiles() throws Exception {
        try (var paths = Files.list(uploads)) { return paths.collect(java.util.stream.Collectors.toSet()); }
    }
}
