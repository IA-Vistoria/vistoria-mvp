package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.storage.StorageService;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Path;
import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "spring.datasource.url=jdbc:h2:mem:exclusao-vistoria;MODE=Oracle;DB_CLOSE_DELAY=-1")
@AutoConfigureMockMvc
class ExclusaoVistoriaIntegrationTest extends FotosIntegrationSupport {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private StorageService storageService;

    private HttpResponse<byte[]> httpDelete(Usuario owner, String path) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                .timeout(Duration.ofSeconds(15));
        if (owner != null) request.header("Authorization", bearer(owner));
        try (var client = HttpClient.newHttpClient()) {
            return client.send(request.DELETE().build(), HttpResponse.BodyHandlers.ofByteArray());
        }
    }

    @Test
    void excluiVistoriaEmRascunhoComFotosELinhasLegadasRetornando204() throws Exception {
        var owner = user();
        var v = create(owner);
        long id = v.get("id").longValue();
        long ambienteId = v.get("ambientes").get(0).get("id").longValue();

        upload(owner, id, ambienteId, "VISAO_GERAL", "foto1.jpg", "image/jpeg", picture("image/jpeg"));
        finishAsyncBeforeCleanup();

        int arquivosAntes = storedFiles().size();
        assertThat(arquivosAntes).isGreaterThanOrEqualTo(1);

        // Insere linha em tb_vistoria_legado
        jdbcTemplate.update("INSERT INTO tb_vistoria_legado (vistoria_id, status) VALUES (?, ?)", id, "DEVOLVIDA_CLIENTE");
        assertThat(jdbcTemplate.queryForObject("SELECT count(*) FROM tb_vistoria_legado WHERE vistoria_id = ?", Integer.class, id))
                .isEqualTo(1);

        var response = httpDelete(owner, "/api/vistorias/" + id);
        assertThat(response.statusCode()).isEqualTo(204);

        // Entidade e dados apagados
        assertThat(inspections.findById(id)).isEmpty();
        assertThat(jdbcTemplate.queryForObject("SELECT count(*) FROM tb_vistoria_legado WHERE vistoria_id = ?", Integer.class, id))
                .isEqualTo(0);

        // Arquivos físicos apagados
        assertThat(storedFiles()).hasSize(arquivosAntes - 1);
    }

    @Test
    void excluiVistoriaFormalizadaComPdfRetornando204() throws Exception {
        var owner = user();
        var v = create(owner);
        long id = v.get("id").longValue();

        // Simula PDF formalizado já salvo
        var pdfPath = storageService.storeBytes(new byte[]{1, 2, 3}, "relatorio-" + id + "-formalizado.pdf");

        mutate(id, stored -> {
            stored.setStatus(VistoriaStatus.RELATORIO_DISPONIVEL);
            stored.registrarRelatorioFormalizado(pdfPath, "abc123sha256fake");
        });

        Path expectedPdfFile = uploads.resolve("relatorio-" + id + "-formalizado.pdf");
        int arquivosAntes = storedFiles().size();
        assertThat(storedFiles()).contains(expectedPdfFile);

        var response = httpDelete(owner, "/api/vistorias/" + id);
        assertThat(response.statusCode()).isEqualTo(204);

        assertThat(inspections.findById(id)).isEmpty();
        assertThat(storedFiles()).doesNotContain(expectedPdfFile);
        assertThat(storedFiles()).hasSize(arquivosAntes - 1);
    }

    @Test
    void retorna409QuandoStatusForAguardandoIa() throws Exception {
        var owner = user();
        var v = create(owner);
        long id = v.get("id").longValue();

        mutate(id, stored -> stored.setStatus(VistoriaStatus.AGUARDANDO_IA));

        mvc.perform(delete("/api/vistorias/" + id)
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("urn:vistoria:problem:analysis-in-progress"))
                .andExpect(jsonPath("$.detail").value("Aguarde a análise terminar para excluir a vistoria."));

        assertThat(inspections.findById(id)).isPresent();
    }

    @Test
    void retorna403AoTentarExcluirVistoriaDeOutroUsuario() throws Exception {
        var owner = user();
        var outrUser = user();
        var v = create(owner);
        long id = v.get("id").longValue();

        mvc.perform(delete("/api/vistorias/" + id)
                        .header("Authorization", bearer(outrUser)))
                .andExpect(status().isForbidden());

        assertThat(inspections.findById(id)).isPresent();
    }

    @Test
    void retorna404AoTentarExcluirVistoriaInexistente() throws Exception {
        var user = user();

        mvc.perform(delete("/api/vistorias/999999")
                        .header("Authorization", bearer(user)))
                .andExpect(status().isNotFound());
    }

    @Test
    void excluiVistoriaComComplementoRemovendoFilhosFotosEArquivos() throws Exception {
        var owner = user();
        var v = create(owner);
        long id = v.get("id").longValue();
        long ambienteId = v.get("ambientes").get(0).get("id").longValue();
        upload(owner, id, ambienteId, "VISAO_GERAL", "origem.jpg", "image/jpeg", picture("image/jpeg"));
        upload(owner, id, ambienteId, "DETALHE", "detalhe.png", "image/png", picture("image/png"));
        finishAsyncBeforeCleanup();
        var fotos = mapper.readTree(httpGet(owner, "/api/vistorias/" + id).body()).get("imagens");
        seedComplemento(id, fotos.get(0).get("id").longValue(), fotos.get(1).get("id").longValue());
        int arquivosAntes = storedFiles().size();

        assertThat(httpDelete(owner, "/api/vistorias/" + id).statusCode()).isEqualTo(204);

        assertThat(inspections.findById(id)).isEmpty();
        assertThat(complementoRepository.findByVistoriaIdOrderByDataCriacaoAscIdAsc(id)).isEmpty();
        assertThat(jdbcTemplate.queryForObject("SELECT count(*) FROM tb_imagem_vistoria WHERE vistoria_id = ?", Integer.class, id)).isZero();
        assertThat(storedFiles()).hasSize(arquivosAntes - 2);
    }
}
