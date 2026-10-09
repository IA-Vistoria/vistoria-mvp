package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem;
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
import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "spring.datasource.url=jdbc:h2:mem:reanalise-foto;MODE=Oracle;DB_CLOSE_DELAY=-1")
@AutoConfigureMockMvc
class ReanaliseFotoIntegrationTest extends FotosIntegrationSupport {
    record Photo(Usuario owner, long inspection, long image) {
        String path() { return "/api/vistorias/" + inspection + "/imagens/" + image + "/reanalise"; }
    }

    Photo photoWithFailedAnalysis() throws Exception {
        doThrow(new IllegalStateException("provedor indisponível")).when(ia).analisarImagem(any(), any());
        var owner = user(); var v = create(owner); long id = v.get("id").longValue();
        var response = upload(owner, id, v.get("ambientes").get(0).get("id").longValue(), "VISAO_GERAL", "fixture.jpg", "image/jpeg", picture("image/jpeg"));
        long image = mapper.readTree(response.body()).get("imagens").get(0).get("id").longValue();
        finishAsyncBeforeCleanup();
        assertThat(images.findById(image).orElseThrow().getStatusAnalise()).isEqualTo(StatusAnaliseImagem.FALHOU);
        doAnswer(invocation -> observation(invocation.getArgument(1))).when(ia).analisarImagem(any(), any());
        return new Photo(owner, id, image);
    }

    HttpResponse<byte[]> httpPost(Usuario owner, String path) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).timeout(Duration.ofSeconds(15));
        if (owner != null) request.header("Authorization", bearer(owner));
        try (var client = HttpClient.newHttpClient()) {
            return client.send(request.POST(HttpRequest.BodyPublishers.noBody()).build(), HttpResponse.BodyHandlers.ofByteArray());
        }
    }

    @Test
    void fotoComAnaliseFalhaVoltaParaPendenteEEhAnalisadaDeNovo() throws Exception {
        var photo = photoWithFailedAnalysis();

        var response = httpPost(photo.owner(), photo.path());

        assertThat(response.statusCode()).isEqualTo(202);
        assertThat(mapper.readTree(response.body()).get("statusAnalise").asText()).isEqualTo("PENDENTE");
        await().atMost(Duration.ofSeconds(15)).until(() ->
                images.findById(photo.image()).orElseThrow().getStatusAnalise() == StatusAnaliseImagem.CONCLUIDA);
        verify(ia, times(2)).analisarImagem(any(), any());
    }

    @Test
    void fotoQueNaoFalhouRetorna409SemNovaAnalise() throws Exception {
        var photo = photoWithFailedAnalysis();
        assertThat(httpPost(photo.owner(), photo.path()).statusCode()).isEqualTo(202);
        await().atMost(Duration.ofSeconds(15)).until(() ->
                images.findById(photo.image()).orElseThrow().getStatusAnalise() == StatusAnaliseImagem.CONCLUIDA);

        var response = httpPost(photo.owner(), photo.path());

        assertThat(response.statusCode()).isEqualTo(409);
        assertThat(response.headers().firstValue("Content-Type").orElse("")).contains("application/problem+json");
        finishAsyncBeforeCleanup();
        verify(ia, times(2)).analisarImagem(any(), any());
    }

    @Test
    void vistoriaForaDoRascunhoRetorna409() throws Exception {
        var photo = photoWithFailedAnalysis();
        mutate(photo.inspection(), stored -> stored.setStatus(VistoriaStatus.AGUARDANDO_IA));

        assertThat(httpPost(photo.owner(), photo.path()).statusCode()).isEqualTo(409);
        assertThat(images.findById(photo.image()).orElseThrow().getStatusAnalise()).isEqualTo(StatusAnaliseImagem.FALHOU);
    }

    @Test
    void outroDonoRecebe403EFotoInexistente404() throws Exception {
        var photo = photoWithFailedAnalysis();

        assertThat(httpPost(user(), photo.path()).statusCode()).isEqualTo(403);
        assertThat(httpPost(photo.owner(), "/api/vistorias/" + photo.inspection() + "/imagens/" + Long.MAX_VALUE + "/reanalise")
                .statusCode()).isEqualTo(404);
        assertThat(images.findById(photo.image()).orElseThrow().getStatusAnalise()).isEqualTo(StatusAnaliseImagem.FALHOU);
    }
}
