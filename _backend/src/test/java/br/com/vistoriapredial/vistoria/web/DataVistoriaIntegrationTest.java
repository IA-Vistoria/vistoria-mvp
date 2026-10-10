package br.com.vistoriapredial.vistoria.web;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:data-vistoria-test;MODE=Oracle;DB_CLOSE_DELAY=-1")
@AutoConfigureMockMvc
class DataVistoriaIntegrationTest extends VistoriaIntegrationSupport {

    @Test
    void criaVistoriaComDataComSucessoERespostaComZ() throws Exception {
        var owner = user();
        var body = new HashMap<>(payload());
        body.put("dataVistoria", "2026-10-15T14:30:00Z");

        var response = json(create(owner, body).andExpect(status().isCreated()));
        long id = response.get("id").longValue();

        assertThat(response.get("dataVistoria").asText()).isEqualTo("2026-10-15T14:30:00Z");

        var entity = inspections.findById(id).orElseThrow();
        assertThat(entity.getDataVistoria()).isEqualTo(
                OffsetDateTime.parse("2026-10-15T14:30:00Z").withOffsetSameInstant(ZoneOffset.UTC).toLocalDateTime());
    }

    @Test
    void criaVistoriaSemDataComSucessoERetornaNull() throws Exception {
        var owner = user();
        var body = new HashMap<>(payload());

        var response = json(create(owner, body).andExpect(status().isCreated()));
        long id = response.get("id").longValue();

        assertThat(response.get("dataVistoria").isNull()).isTrue();

        var entity = inspections.findById(id).orElseThrow();
        assertThat(entity.getDataVistoria()).isNull();
    }

    @Test
    void rejeitaCriacaoComDataForaDoIntervaloPermitido() throws Exception {
        var owner = user();

        // Mais de 1 ano no passado (ex: 400 dias atrás)
        var bodyPassado = new HashMap<>(payload());
        bodyPassado.put("dataVistoria", OffsetDateTime.now(ZoneOffset.UTC).minusDays(400).toString());

        create(owner, bodyPassado)
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.type").value("urn:vistoria:problem:validation-error"))
                .andExpect(jsonPath("$.errors[0].pointer").value("#/dataVistoria"))
                .andExpect(jsonPath("$.errors[0].detail").value(
                        "A data da vistoria deve estar entre um ano atrás e dois anos à frente."));

        // Mais de 2 anos no futuro (ex: 800 dias à frente)
        var bodyFuturo = new HashMap<>(payload());
        bodyFuturo.put("dataVistoria", OffsetDateTime.now(ZoneOffset.UTC).plusDays(800).toString());

        create(owner, bodyFuturo)
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.type").value("urn:vistoria:problem:validation-error"))
                .andExpect(jsonPath("$.errors[0].pointer").value("#/dataVistoria"))
                .andExpect(jsonPath("$.errors[0].detail").value(
                        "A data da vistoria deve estar entre um ano atrás e dois anos à frente."));
    }

    @Test
    void alteraDataVistoriaComSucessoELimpaComNull() throws Exception {
        var owner = user();
        var v = create(owner);
        long id = v.get("id").longValue();
        long version = v.get("version").longValue();

        // 1. Atualiza definindo uma data válida
        String novaData = "2026-11-20T09:00:00Z";
        mvc.perform(put("/api/vistorias/" + id + "/dados")
                .header("Authorization", bearer(owner))
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsBytes(Map.of(
                        "version", version,
                        "endereco", "Rua Atualizada, 999",
                        "dataVistoria", novaData
                ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.dataVistoria").value(novaData));

        var vistoriaDefinida = inspections.findById(id).orElseThrow();
        assertThat(vistoriaDefinida.getDataVistoria()).isEqualTo(
                OffsetDateTime.parse(novaData).withOffsetSameInstant(ZoneOffset.UTC).toLocalDateTime());

        // 2. Limpa passando dataVistoria como null (ou omitido)
        long novaVersion = vistoriaDefinida.getVersion();
        var payloadLimpar = new HashMap<String, Object>();
        payloadLimpar.put("version", novaVersion);
        payloadLimpar.put("endereco", "Rua Atualizada, 999");
        payloadLimpar.put("dataVistoria", null);

        mvc.perform(put("/api/vistorias/" + id + "/dados")
                .header("Authorization", bearer(owner))
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsBytes(payloadLimpar)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.dataVistoria").value(org.hamcrest.Matchers.nullValue()));

        var vistoriaLimpa = inspections.findById(id).orElseThrow();
        assertThat(vistoriaLimpa.getDataVistoria()).isNull();

        // 3. Tenta alterar para data inválida (fora do limite) -> 422
        long versionAposLimpar = vistoriaLimpa.getVersion();
        mvc.perform(put("/api/vistorias/" + id + "/dados")
                .header("Authorization", bearer(owner))
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsBytes(Map.of(
                        "version", versionAposLimpar,
                        "endereco", "Rua Atualizada, 999",
                        "dataVistoria", OffsetDateTime.now(ZoneOffset.UTC).plusDays(900).toString()
                ))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.type").value("urn:vistoria:problem:validation-error"))
                .andExpect(jsonPath("$.errors[0].pointer").value("#/dataVistoria"));
    }
}
