package br.com.vistoriapredial.vistoria.web;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.MediaType;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** C06 ponta a ponta: snapshot v3, apontamento com origem estável, ciência da comparação atual e formalização. */
class ComplementoRevisaoIntegrationTest extends ComplementoIntegrationSupport {

    @ParameterizedTest
    @ValueSource(strings = {"revisao", "revisao/lote"})
    void respostaSemCienciaDaComparacaoAtualRetorna409SemAlterarManifestacao(String endpoint) throws Exception {
        Cenario c = cenario();
        mvc.perform(put("/api/vistorias/" + c.vistoriaId() + "/revisao")
                .header("Authorization", bearer(c.dono())).contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsBytes(Map.of("imagemId", c.origem().imagemId(), "indiceAchado", 0,
                        "decisao", "CONTESTO", "contexto", "Pode ser sombra"))))
                .andExpect(status().isOk());
        JsonNode criado = criarComplemento(c, detalhe(320));
        await(() -> complementoRepository.findById(criado.get("id").asText()).orElseThrow().getStatus()
                == br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem.CONCLUIDA);
        JsonNode vistoria = reenviarEAguardarRevisao(c);
        String respostaAnterior = inspections.findById(c.vistoriaId()).orElseThrow().getRevisaoUsuario();
        Map<String, Object> semCiencia = endpoint.endsWith("/lote")
                ? Map.of("membros", membros(vistoria.get("apontamentos").get(0)), "decisao", "CONCORDO")
                : Map.of("imagemId", c.origem().imagemId(), "indiceAchado", 0, "decisao", "CONCORDO");

        mvc.perform(put("/api/vistorias/" + c.vistoriaId() + "/" + endpoint)
                .header("Authorization", bearer(c.dono())).contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsBytes(semCiencia)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("urn:vistoria:problem:complemento-conflict"));

        assertThat(inspections.findById(c.vistoriaId()).orElseThrow().getRevisaoUsuario())
                .isEqualTo(respostaAnterior);
    }

    JsonNode reenviarEAguardarRevisao(Cenario c) throws Exception {
        submit(c.dono(), c.vistoriaId(), true).andExpect(status().isAccepted());
        await(() -> inspections.findById(c.vistoriaId()).orElseThrow()
                .getStatus() == br.com.vistoriapredial.vistoria.domain.VistoriaStatus.REVISAO_PENDENTE);
        return json(read(c.dono(), c.vistoriaId()).andExpect(status().isOk()));
    }

    List<Map<String, Object>> membros(JsonNode apontamento) {
        return java.util.stream.StreamSupport.stream(apontamento.get("membros").spliterator(), false)
                .map(m -> Map.<String, Object>of("imagemId", m.get("imagemId").longValue(),
                        "indiceAchado", m.get("indiceAchado").intValue()))
                .toList();
    }

    @Test
    void comparacaoConcluidaGeraSnapshotV3ApontamentoComOrigemEstavelECienciaDaComparacaoAtual() throws Exception {
        Cenario c = cenario();
        mvc.perform(put("/api/vistorias/" + c.vistoriaId() + "/revisao").header("Authorization", bearer(c.dono()))
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsBytes(Map.of("imagemId", c.origem().imagemId(), "indiceAchado", 0,
                        "decisao", "CONTESTO", "contexto", "É uma sombra"))))
                .andExpect(status().isOk());
        JsonNode criado = criarComplemento(c, detalhe(320));
        await(() -> complementoRepository.findById(criado.get("id").asText()).orElseThrow().getStatus()
                == br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem.CONCLUIDA);

        JsonNode vistoria = reenviarEAguardarRevisao(c);

        assertThat(vistoria.get("analiseIa").get("version").intValue()).isEqualTo(3);
        assertThat(vistoria.get("analiseIa").get("complementos")).hasSize(1);
        String preLaudo = inspections.findById(c.vistoriaId()).orElseThrow().getPreLaudoIa();
        assertThat(preLaudo).contains("previousResponses").contains("É uma sombra");
        JsonNode apontamento = vistoria.get("apontamentos").get(0);
        assertThat(apontamento.get("respondido").booleanValue()).isFalse();
        assertThat(apontamento.get("complementoAtualId").asText()).isEqualTo(criado.get("id").asText());
        assertThat(apontamento.get("referenciaComplemento").get("imagemId").longValue()).isEqualTo(c.origem().imagemId());
        assertThat(apontamento.get("referenciaComplemento").get("indiceAchado").intValue()).isZero();
        assertThat(apontamento.get("referenciaComplemento").get("analiseHash").asText()).isEqualTo(c.origem().analiseHash());
        assertThat(apontamento.get("fotos")).hasSize(2);
        // a resposta anterior continua armazenada, rotulada como anterior ao esclarecimento
        assertThat(vistoria.get("manifestacoes")).hasSize(1);

        // resposta sobre comparação ultrapassada ou inexistente é recusada
        Map<String, Object> corpo = Map.of("membros", membros(apontamento), "decisao", "CONCORDO",
                "complementoId", UUID.randomUUID().toString());
        mvc.perform(put("/api/vistorias/" + c.vistoriaId() + "/revisao/lote").header("Authorization", bearer(c.dono()))
                .contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsBytes(corpo)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("urn:vistoria:problem:complemento-conflict"));
        // formalizar sem a ciência atual é recusado (resposta antiga não vale)
        command(c.dono(), c.vistoriaId(), "relatorio").andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("urn:vistoria:problem:incomplete-review"));

        Map<String, Object> atual = Map.of("membros", membros(apontamento), "decisao", "CONCORDO",
                "complementoId", criado.get("id").asText());
        JsonNode depois = json(mvc.perform(put("/api/vistorias/" + c.vistoriaId() + "/revisao/lote")
                .header("Authorization", bearer(c.dono())).contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsBytes(atual))).andExpect(status().isOk()));
        assertThat(depois.get("apontamentos").get(0).get("respondido").booleanValue()).isTrue();

        command(c.dono(), c.vistoriaId(), "relatorio").andExpect(status().isOk());
    }

    @Test
    void respostaIndividualComComparacaoUltrapassadaRetorna409() throws Exception {
        Cenario c = cenario();
        JsonNode criado = criarComplemento(c, detalhe(320));
        await(() -> complementoRepository.findById(criado.get("id").asText()).orElseThrow().getStatus()
                == br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem.CONCLUIDA);
        reenviarEAguardarRevisao(c);

        mvc.perform(put("/api/vistorias/" + c.vistoriaId() + "/revisao").header("Authorization", bearer(c.dono()))
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsBytes(Map.of("imagemId", c.origem().imagemId(), "indiceAchado", 0,
                        "decisao", "CONCORDO", "complementoId", UUID.randomUUID().toString()))))
                .andExpect(status().isConflict());
        mvc.perform(put("/api/vistorias/" + c.vistoriaId() + "/revisao").header("Authorization", bearer(c.dono()))
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsBytes(Map.of("imagemId", c.origem().imagemId(), "indiceAchado", 0,
                        "decisao", "CONCORDO", "complementoId", criado.get("id").asText()))))
                .andExpect(status().isOk());
    }

    @Test
    void formalizarComProcessamentoAtivoImpedeENaoGravaPdf() throws Exception {
        Cenario c = cenario();
        ia.armarPortaoProximaComparacao();
        JsonNode criado = criarComplemento(c, detalhe(320));
        UUID id = UUID.fromString(criado.get("id").asText());
        assertThat(ia.aguardarInicioComparacao(id)).isTrue();
        mutate(c.vistoriaId(), s -> s.setStatus(br.com.vistoriapredial.vistoria.domain.VistoriaStatus.REVISAO_PENDENTE));

        command(c.dono(), c.vistoriaId(), "relatorio").andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("urn:vistoria:problem:complemento-conflict"));

        var depois = inspections.findById(c.vistoriaId()).orElseThrow();
        assertThat(depois.getRelatorioPdfPath()).isNull();
        assertThat(depois.getStatus()).isEqualTo(br.com.vistoriapredial.vistoria.domain.VistoriaStatus.REVISAO_PENDENTE);
        ia.liberarComparacao(id);
    }

    @Test
    void analiseDaFotoExpoeReferenciaDoPontoParaOComplemento() throws Exception {
        Cenario c = cenario();

        mvc.perform(get("/api/vistorias/" + c.vistoriaId() + "/imagens/" + c.origem().imagemId() + "/analise")
                        .header("Authorization", bearer(c.dono())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.achados[0].referenciaComplemento.imagemId").value(c.origem().imagemId()))
                .andExpect(jsonPath("$.achados[0].referenciaComplemento.indiceAchado").value(0))
                .andExpect(jsonPath("$.achados[0].referenciaComplemento.analiseHash").value(c.origem().analiseHash()));
    }
}
