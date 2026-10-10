package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:alterar-dados-test;MODE=Oracle;DB_CLOSE_DELAY=-1")
@AutoConfigureMockMvc
class AlterarDadosVistoriaIntegrationTest extends VistoriaIntegrationSupport {

    @Test
    void alteraEnderecoComSucessoRetornando200EIncrementandoVersion() throws Exception {
        var owner = user();
        var v = create(owner);
        long id = v.get("id").longValue();
        long version = v.get("version").longValue();

        mvc.perform(put("/api/vistorias/" + id + "/dados")
                .header("Authorization", bearer(owner))
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsBytes(Map.of(
                        "version", version,
                        "endereco", "Rua das Laranjeiras, 456"
                ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.endereco").value("Rua das Laranjeiras, 456"))
                .andExpect(jsonPath("$.version").value(version + 1));

        var atualizada = inspections.findById(id).orElseThrow();
        assertThat(atualizada.getEndereco()).isEqualTo("Rua das Laranjeiras, 456");
    }

    @Test
    void retorna409QuandoVistoriaJaFormalizada() throws Exception {
        var owner = user();
        var v = create(owner);
        long id = v.get("id").longValue();
        long version = v.get("version").longValue();

        mutate(id, vistoria -> vistoria.setStatus(VistoriaStatus.RELATORIO_DISPONIVEL));
        long versionAtualizada = inspections.findById(id).orElseThrow().getVersion();

        mvc.perform(put("/api/vistorias/" + id + "/dados")
                .header("Authorization", bearer(owner))
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsBytes(Map.of(
                        "version", versionAtualizada,
                        "endereco", "Novo Endereço"
                ))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("urn:vistoria:problem:report-finalized"));
    }

    @Test
    void retorna409QuandoVersionDivergente() throws Exception {
        var owner = user();
        var v = create(owner);
        long id = v.get("id").longValue();
        long version = v.get("version").longValue();

        mvc.perform(put("/api/vistorias/" + id + "/dados")
                .header("Authorization", bearer(owner))
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsBytes(Map.of(
                        "version", version + 99,
                        "endereco", "Novo Endereço"
                ))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("urn:vistoria:problem:stale-inspection"));
    }

    @Test
    void retorna422QuandoEnderecoEmBranco() throws Exception {
        var owner = user();
        var v = create(owner);
        long id = v.get("id").longValue();
        long version = v.get("version").longValue();

        mvc.perform(put("/api/vistorias/" + id + "/dados")
                .header("Authorization", bearer(owner))
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsBytes(Map.of(
                        "version", version,
                        "endereco", "   "
                ))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.type").value("urn:vistoria:problem:validation-error"));
    }
}
