package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "spring.datasource.url=jdbc:h2:mem:remocao-foto;MODE=Oracle;DB_CLOSE_DELAY=-1")
@AutoConfigureMockMvc
class RemocaoFotoIntegrationTest extends FotosIntegrationSupport {
    record Photo(Usuario owner, long inspection, long image) {
        String path() { return "/api/vistorias/" + inspection + "/imagens/" + image; }
    }

    Photo uploadPhoto() throws Exception {
        var owner = user(); var v = create(owner); long id = v.get("id").longValue();
        var response = upload(owner, id, v.get("ambientes").get(0).get("id").longValue(), "VISAO_GERAL", "fixture.jpg", "image/jpeg", picture("image/jpeg"));
        finishAsyncBeforeCleanup();
        return new Photo(owner, id, mapper.readTree(response.body()).get("imagens").get(0).get("id").longValue());
    }

    HttpResponse<byte[]> httpDelete(Usuario owner, String path) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).timeout(Duration.ofSeconds(15));
        if (owner != null) request.header("Authorization", bearer(owner));
        try (var client = HttpClient.newHttpClient()) {
            return client.send(request.DELETE().build(), HttpResponse.BodyHandlers.ofByteArray());
        }
    }

    @Test
    void removeFotoEmRascunhoEApagaOArquivo() throws Exception {
        var photo = uploadPhoto();
        int arquivosAntes = storedFiles().size();

        var response = httpDelete(photo.owner(), photo.path());

        assertThat(response.statusCode()).isEqualTo(204);
        assertThat(images.findById(photo.image())).isEmpty();
        assertThat(storedFiles()).hasSize(arquivosAntes - 1);
        var vistoria = mapper.readTree(httpGet(photo.owner(), "/api/vistorias/" + photo.inspection()).body());
        assertThat(vistoria.get("imagens")).isEmpty();
    }

    @Test
    void foraDoRascunhoRetorna409SemRemover() throws Exception {
        var photo = uploadPhoto();
        mutate(photo.inspection(), stored -> stored.setStatus(VistoriaStatus.AGUARDANDO_IA));
        int arquivosAntes = storedFiles().size();

        assertThat(httpDelete(photo.owner(), photo.path()).statusCode()).isEqualTo(409);
        assertThat(images.findById(photo.image())).isPresent();
        assertThat(storedFiles()).hasSize(arquivosAntes);
    }

    @Test
    void outroDonoRecebe403EFotoInexistente404() throws Exception {
        var photo = uploadPhoto();

        assertThat(httpDelete(user(), photo.path()).statusCode()).isEqualTo(403);
        assertThat(httpDelete(photo.owner(), "/api/vistorias/" + photo.inspection() + "/imagens/" + Long.MAX_VALUE)
                .statusCode()).isEqualTo(404);
        assertThat(images.findById(photo.image())).isPresent();
    }

    @Test
    void fotoLigadaAComplementoNaoESaiIsoladamente() throws Exception {
        var owner = user(); var v = create(owner); long id = v.get("id").longValue();
        long room = v.get("ambientes").get(0).get("id").longValue();
        upload(owner, id, room, "VISAO_GERAL", "origem.jpg", "image/jpeg", picture("image/jpeg"));
        upload(owner, id, room, "DETALHE", "detalhe.png", "image/png", picture("image/png"));
        finishAsyncBeforeCleanup();
        var fotos = mapper.readTree(httpGet(owner, "/api/vistorias/" + id).body()).get("imagens");
        long origem = fotos.get(0).get("id").longValue(); long detalhe = fotos.get(1).get("id").longValue();
        seedComplemento(id, origem, detalhe);
        int arquivosAntes = storedFiles().size();

        for (long foto : new long[] {origem, detalhe}) {
            var response = httpDelete(owner, "/api/vistorias/" + id + "/imagens/" + foto);
            assertThat(response.statusCode()).isEqualTo(409);
            assertThat(mapper.readTree(response.body()).get("type").asText()).isEqualTo("urn:vistoria:problem:complemento-conflict");
            assertThat(images.findById(foto)).isPresent();
        }
        assertThat(storedFiles()).hasSize(arquivosAntes);
        assertThat(complementoRepository.findByVistoriaIdOrderByDataCriacaoAscIdAsc(id)).hasSize(1);
    }
}
