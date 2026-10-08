package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;

import java.nio.file.*;
import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "spring.datasource.url=jdbc:h2:mem:conteudo-foto;MODE=Oracle;DB_CLOSE_DELAY=-1")
@AutoConfigureMockMvc
class ConteudoFotoIntegrationTest extends FotosIntegrationSupport {
    record Photo(br.com.vistoriapredial.usuario.domain.Usuario owner, long inspection, long image, byte[] bytes) {
        String path() { return "/api/vistorias/" + inspection + "/imagens/" + image + "/conteudo"; }
    }
    Photo photo(String mime) throws Exception {
        var owner = user(); var v = create(owner); byte[] bytes = picture(mime);
        var response = upload(owner, v.get("id").longValue(), v.get("ambientes").get(0).get("id").longValue(), "VISAO_GERAL", "fixture.jpg", mime, bytes);
        assertThat(response.statusCode()).isEqualTo(200);
        finishAsyncBeforeCleanup();
        long image = mapper.readTree(response.body()).get("imagens").get(0).get("id").longValue();
        return new Photo(owner, v.get("id").longValue(), image, bytes);
    }
    void error(java.net.http.HttpResponse<byte[]> response, int status) throws Exception {
        assertThat(response.statusCode()).isEqualTo(status);
        assertThat(response.headers().firstValue("Content-Type").orElseThrow()).startsWith("application/problem+json");
        assertThat(mapper.readTree(response.body()).get("status").intValue()).isEqualTo(status);
        assertThat(new String(response.body(), StandardCharsets.UTF_8)).doesNotContain(uploads.toString(), "fixture.jpg", "hash-fixture");
    }
    @ParameterizedTest @ValueSource(strings = {"image/jpeg", "image/png", "image/webp"})
    void recuperaMesmosBytesMimeLengthENoStore(String mime) throws Exception {
        var photo = photo(mime);
        var response = httpGet(photo.owner(), photo.path());
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.body()).isEqualTo(photo.bytes());
        assertThat(response.headers().firstValue("Content-Type").orElseThrow()).isEqualTo(mime);
        assertThat(response.headers().firstValue("Content-Length").orElseThrow()).isEqualTo(Integer.toString(photo.bytes().length));
        assertThat(response.headers().firstValue("Cache-Control").orElseThrow()).contains("no-store", "private");
    }
    @Test
    void fotoAlheiaRetorna403SemBytes() throws Exception {
        var photo = photo("image/jpeg"); var response = httpGet(user(), photo.path());
        error(response, 403);
        assertThat(response.body()).isNotEqualTo(photo.bytes());
    }
    @Test
    void idsDeVistoriasDiferentesRetornam404() throws Exception {
        var photo = photo("image/jpeg"); long other = create(photo.owner()).get("id").longValue();
        error(httpGet(photo.owner(), "/api/vistorias/" + other + "/imagens/" + photo.image() + "/conteudo"), 404);
    }
    @ParameterizedTest @ValueSource(strings = {"imagem", "vistoria", "arquivo"})
    void recursoAusenteRetorna404(String scenario) throws Exception {
        var photo = photo("image/png"); long inspection = photo.inspection(); long image = photo.image();
        if (scenario.equals("imagem")) image = Long.MAX_VALUE;
        if (scenario.equals("vistoria")) inspection = Long.MAX_VALUE;
        if (scenario.equals("arquivo")) Files.delete(uploads.resolve(Path.of(images.findById(image).orElseThrow().getUrl()).getFileName()));
        error(httpGet(photo.owner(), "/api/vistorias/" + inspection + "/imagens/" + image + "/conteudo"), 404);
    }
    @Test
    void semJwtRetorna401SemBytes() throws Exception {
        var photo = photo("image/jpeg"); error(httpGet(null, photo.path()), 401);
    }
    @Test
    void idInconversivelRetorna400() throws Exception {
        error(httpGet(user(), "/api/vistorias/invalido/imagens/1/conteudo"), 400);
    }
    @Test
    void caminhoInternoNaoEhRecursoPublico() throws Exception {
        var photo = photo("image/jpeg"); String path = images.findById(photo.image()).orElseThrow().getUrl();
        error(httpGet(photo.owner(), "/" + path), 404);
        assertThat(Files.readAllBytes(uploads.resolve(Path.of(path).getFileName()))).isEqualTo(photo.bytes());
    }
    @Test
    void pathTraversalPersistidoNaoLeArquivoForaDaRaiz() throws Exception {
        var photo = photo("image/jpeg");
        mutate(photo.inspection(), v -> v.getImagens().get(0).setUrl("../../arquivo-externo.jpg"));
        error(httpGet(photo.owner(), photo.path()), 400);
    }
    @Test
    void engenheiroAcessaApenasNaFila() throws Exception {
        var photo = photo("image/jpeg"); var engineer = user(PerfilEnum.ROLE_ENGENHEIRO);
        error(httpGet(engineer, photo.path()), 409);
        mutate(photo.inspection(), v -> v.setStatus(VistoriaStatus.AGUARDANDO_ENGENHEIRO));
        var response = httpGet(engineer, photo.path());
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.body()).isEqualTo(photo.bytes());
    }
}
