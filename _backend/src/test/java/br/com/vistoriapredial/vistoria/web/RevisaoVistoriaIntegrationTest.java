package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.usuario.domain.*;
import br.com.vistoriapredial.vistoria.domain.*;
import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class RevisaoVistoriaIntegrationTest extends RelatorioIntegrationSupport {
    Map<String,Object> review(JsonNode v,String decision,String context) {
        var input=new HashMap<String,Object>();input.put("imagemId",v.get("imagens").get(0).get("id").longValue());
        input.put("indiceAchado",0);input.put("decisao",decision);input.put("contexto",context);return input;
    }
    ResultActions edit(Usuario owner,long id,Object input) throws Exception {
        return mvc.perform(put("/api/vistorias/"+id+"/revisao").header("Authorization",bearer(owner))
                .contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsBytes(input)));
    }
    @ParameterizedTest @ValueSource(strings={"CONCORDO","CONTESTO","CONTEXTO_ADICIONAL"})
    void manifestaSeparadamenteEPreservaTodosOsCamposDaIa(String decision) throws Exception {
        var owner=user();var v=analyzed(owner);long id=v.get("id").longValue();var before=inspections.findById(id).orElseThrow();
        String original=before.getPreLaudoIa();var input=review(v,decision,"  Contexto do cliente  ");
        var result=json(edit(owner,id,input).andExpect(status().isOk()));
        var after=inspections.findById(id).orElseThrow();var stored=mapper.readTree(after.getRevisaoUsuario()).get("revisoes").get(0);
        assertThat(after.getPreLaudoIa()).isEqualTo(original);assertThat(result.get("analiseIa")).isEqualTo(v.get("analiseIa"));
        assertThat(stored.get("imagemId").longValue()).isEqualTo(input.get("imagemId"));assertThat(stored.get("indiceAchado").intValue()).isZero();
        assertThat(stored.get("decisao").asText()).isEqualTo(decision);assertThat(stored.get("contexto").asText()).isEqualTo("Contexto do cliente");
        assertThat(stored.get("tipoCorrigido").isNull()).isTrue();assertThat(stored.get("revisadoEm").asText()).isNotBlank();
        var reloaded=json(read(owner,id));assertThat(reloaded.get("manifestacoes")).isEqualTo(result.get("manifestacoes"));
        assertThat(after.getVersion()).isEqualTo(before.getVersion()+1);assertThat(after.getStatus()).isEqualTo(VistoriaStatus.REVISAO_PENDENTE);
    }
    @Test void repeticaoAtualizaUmaManifestacaoSemDuplicarNemAlterarIa() throws Exception {
        var owner=user();var v=analyzed(owner);long id=v.get("id").longValue();String original=inspections.findById(id).orElseThrow().getPreLaudoIa();
        edit(owner,id,review(v,"CONCORDO",null)).andExpect(status().isOk());
        var after=json(edit(owner,id,review(v,"CONTESTO","É uma sombra")).andExpect(status().isOk()));
        assertThat(after.get("manifestacoes")).hasSize(1);assertThat(after.get("manifestacoes").get(0).get("decisao").asText()).isEqualTo("CONTESTO");
        assertThat(after.get("manifestacoes").get(0).get("contexto").asText()).isEqualTo("É uma sombra");
        assertThat(inspections.findById(id).orElseThrow().getPreLaudoIa()).isEqualTo(original);
    }
    @ParameterizedTest @ValueSource(strings={"indiceNegativo","indiceAusente","indiceInexistente","imagemAlheia","imagemInexistente","contextoLongo","contestacaoVazia","contextoVazio","decisaoLegada","decisaoNula"})
    void rejeitaManifestacaoInvalidaSemModificarIaOuRevisao(String scenario) throws Exception {
        var owner=user();var v=analyzed(owner);long id=v.get("id").longValue();var before=inspections.findById(id).orElseThrow();
        var input=review(v,"CONCORDO",null);int expected=422;
        switch(scenario) {
            case "indiceNegativo"->input.put("indiceAchado",-1);
            case "indiceAusente"->input.remove("indiceAchado");
            case "indiceInexistente"->{input.put("indiceAchado",99);expected=404;}
            case "imagemAlheia"->{var other=analyzed(user());input.put("imagemId",other.get("imagens").get(0).get("id").longValue());expected=404;}
            case "imagemInexistente"->{input.put("imagemId",Long.MAX_VALUE);expected=404;}
            case "contextoLongo"->input.put("contexto","x".repeat(1001));
            case "contestacaoVazia"->{input.put("decisao","CONTESTO");input.put("contexto","  ");}
            case "contextoVazio"->input.put("decisao","CONTEXTO_ADICIONAL");
            case "decisaoLegada"->input.put("decisao","CORRIGIDO");
            case "decisaoNula"->input.remove("decisao");
        }
        edit(owner,id,input).andExpect(status().is(expected)).andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON)).andExpect(jsonPath("$.status").value(expected));
        var after=inspections.findById(id).orElseThrow();assertThat(after.getPreLaudoIa()).isEqualTo(before.getPreLaudoIa());
        assertThat(after.getRevisaoUsuario()).isNull();assertThat(after.getVersion()).isEqualTo(before.getVersion());assertThat(after.getStatus()).isEqualTo(before.getStatus());
    }
    @Test void limite1000EConcordanciaSemContextoSaoAceitosEmRevisaoPendente() throws Exception {
        var owner=user();var v=analyzed(owner);long id=v.get("id").longValue();
        edit(owner,id,review(v,"CONCORDO",null)).andExpect(status().isOk());
        edit(owner,id,review(v,"CONTEXTO_ADICIONAL","x".repeat(1000))).andExpect(status().isOk());
        var after=json(read(owner,id));assertThat(after.get("manifestacoes").get(0).get("contexto").asText()).hasSize(1000);
        assertThat(after.get("status").asText()).isEqualTo("REVISAO_PENDENTE");assertThat(after.get("analiseIa")).isEqualTo(v.get("analiseIa"));
    }
    @Test void revisaoEmRelatorioFormalizadoRetorna409ReportFinalizedENaoAlteraRevisao() throws Exception {
        var owner=user();var v=analyzed(owner);long id=v.get("id").longValue();reviewAll(owner,id);command(owner,id,"relatorio").andExpect(status().isOk());
        var before=inspections.findById(id).orElseThrow();
        edit(owner,id,review(v,"CONCORDO",null))
                .andExpect(status().isConflict())
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.type").value("urn:vistoria:problem:report-finalized"))
                .andExpect(jsonPath("$.detail").value("Este relatório já foi formalizado e não pode mais ser alterado."));
        var after=inspections.findById(id).orElseThrow();
        assertThat(after.getRevisaoUsuario()).isEqualTo(before.getRevisaoUsuario());
        assertThat(after.getVersion()).isEqualTo(before.getVersion());
    }
    @Test void estadoDonoAusenciaEJwtNaoAlteramRevisao() throws Exception {
        var owner=user();var v=analyzed(owner);long id=v.get("id").longValue();var input=review(v,"CONCORDO",null);
        edit(user(),id,input).andExpect(status().isForbidden());
        edit(owner,Long.MAX_VALUE,input).andExpect(status().isNotFound());
        mvc.perform(put("/api/vistorias/"+id+"/revisao").contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsBytes(input))).andExpect(status().isUnauthorized());
        mutate(id,s->s.setStatus(VistoriaStatus.EM_RASCUNHO));edit(owner,id,input).andExpect(status().isConflict());
        assertThat(inspections.findById(id).orElseThrow().getRevisaoUsuario()).isNull();
    }
    @Test void atualizacoesNaMesmaVersaoNaoPerdemManifestacao() throws Exception {
        var owner=user();var v=analyzed(owner);long id=v.get("id").longValue();var before=inspections.findById(id).orElseThrow();
        assertThat(concurrent(id,()->edit(owner,id,review(v,"CONTESTO","Contexto preservado")).andReturn().getResponse().getStatus()))
                .containsExactlyInAnyOrder(200,409);
        var after=inspections.findById(id).orElseThrow();assertThat(after.getVersion()).isEqualTo(before.getVersion()+1);
        var reviews=mapper.readTree(after.getRevisaoUsuario()).get("revisoes");assertThat(reviews).hasSize(1);
        assertThat(reviews.get(0).get("contexto").asText()).isEqualTo("Contexto preservado");assertThat(after.getPreLaudoIa()).isEqualTo(before.getPreLaudoIa());
    }

    ResultActions editBatch(Usuario owner, long id, Object input) throws Exception {
        return mvc.perform(put("/api/vistorias/" + id + "/revisao/lote").header("Authorization", bearer(owner))
                .contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsBytes(input)));
    }

    @Test void revisaoLoteGravaTodosOsMembros() throws Exception {
        var owner = user();
        var v = create(owner);
        long id = v.get("id").longValue();
        long img1 = seedImage(v, 0, CategoriaEvidencia.VISAO_GERAL);
        long img2 = seedImage(v, 1, CategoriaEvidencia.VISAO_GERAL);
        submit(owner, id, true).andExpect(status().isAccepted());
        await(() -> inspections.findById(id).orElseThrow().getStatus() == VistoriaStatus.REVISAO_PENDENTE);

        var batchInput = Map.of(
                "membros", List.of(
                        Map.of("imagemId", img1, "indiceAchado", 0),
                        Map.of("imagemId", img2, "indiceAchado", 0)
                ),
                "decisao", "CONCORDO",
                "contexto", "Verificado em conjunto"
        );

        var result = json(editBatch(owner, id, batchInput).andExpect(status().isOk()));
        assertThat(result.path("manifestacoes")).hasSize(2);
        var stored = inspections.findById(id).orElseThrow();
        var reviews = mapper.readTree(stored.getRevisaoUsuario()).get("revisoes");
        assertThat(reviews).hasSize(2);
    }

    @Test void revisaoLoteRejeitaMembroInexistenteSemGravarNenhum() throws Exception {
        var owner = user();
        var v = analyzed(owner);
        long id = v.get("id").longValue();
        long imgValida = v.get("imagens").get(0).get("id").longValue();

        var batchInput = Map.of(
                "membros", List.of(
                        Map.of("imagemId", imgValida, "indiceAchado", 0),
                        Map.of("imagemId", 999999L, "indiceAchado", 0)
                ),
                "decisao", "CONCORDO"
        );

        editBatch(owner, id, batchInput).andExpect(status().isNotFound());
        var after = inspections.findById(id).orElseThrow();
        assertThat(after.getRevisaoUsuario()).isNull();
    }

    @Test void revisaoLoteRejeitaMembrosDuplicadosCom422() throws Exception {
        var owner = user();
        var v = analyzed(owner);
        long id = v.get("id").longValue();
        long imgValida = v.get("imagens").get(0).get("id").longValue();

        var batchInput = Map.of(
                "membros", List.of(
                        Map.of("imagemId", imgValida, "indiceAchado", 0),
                        Map.of("imagemId", imgValida, "indiceAchado", 0)
                ),
                "decisao", "CONCORDO"
        );

        editBatch(owner, id, batchInput).andExpect(status().isUnprocessableEntity());
        var after = inspections.findById(id).orElseThrow();
        assertThat(after.getRevisaoUsuario()).isNull();
    }

    @Test void revisaoLoteEmStatusInvalidoRetorna409() throws Exception {
        var owner = user();
        var v = analyzed(owner);
        long id = v.get("id").longValue();
        long imgValida = v.get("imagens").get(0).get("id").longValue();
        mutate(id, s -> s.setStatus(VistoriaStatus.EM_RASCUNHO));

        var batchInput = Map.of(
                "membros", List.of(
                        Map.of("imagemId", imgValida, "indiceAchado", 0)
                ),
                "decisao", "CONCORDO"
        );

        editBatch(owner, id, batchInput).andExpect(status().isConflict());
        var after = inspections.findById(id).orElseThrow();
        assertThat(after.getRevisaoUsuario()).isNull();
    }
}
