package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.vistoria.domain.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

import java.time.LocalDateTime;
import java.time.Clock;
import org.springframework.beans.factory.annotation.Autowired;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class FormalizacaoRelatorioIntegrationTest extends RelatorioIntegrationSupport {
    @Autowired Clock clock;
    @Test void formalizaComDataPreservandoAnaliseFotosEManifestacoes() throws Exception {
        var owner=user();var v=analyzed(owner);long id=v.get("id").longValue();
        reviewAll(owner,id);
        var before=inspections.findById(id).orElseThrow();var start=LocalDateTime.now(clock);
        command(owner,id,"relatorio").andExpect(status().isOk()).andExpect(jsonPath("$.status").value("RELATORIO_DISPONIVEL"));
        var end=LocalDateTime.now(clock);var after=inspections.findById(id).orElseThrow();
        assertThat(after.getStatus()).isEqualTo(VistoriaStatus.RELATORIO_DISPONIVEL);assertThat(after.getDataConclusao()).isBetween(start,end);
        assertThat(after.getPreLaudoIa()).isEqualTo(before.getPreLaudoIa());assertThat(after.getRevisaoUsuario()).isEqualTo(before.getRevisaoUsuario());
        assertThat(after.getImagens().stream().map(ImagemVistoria::getId)).containsExactlyElementsOf(before.getImagens().stream().map(ImagemVistoria::getId).toList());
        assertThat(after.getVersion()).isEqualTo(before.getVersion()+1);
    }
    @Test void pendenciaDeManifestacaoRetorna409SemFormalizar() throws Exception {
        var owner=user();var v=analyzed(owner);long id=v.get("id").longValue();
        assertThat(v.get("analiseIa").get("imagens").get(0).get("achados")).isNotEmpty();
        var before=inspections.findById(id).orElseThrow();
        command(owner,id,"relatorio").andExpect(status().isConflict())
                .andExpect(content().contentType(org.springframework.http.MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.type").value("urn:vistoria:problem:incomplete-review"))
                .andExpect(jsonPath("$.status").value(409));
        var after=inspections.findById(id).orElseThrow();
        assertThat(after.getStatus()).isEqualTo(VistoriaStatus.REVISAO_PENDENTE);
        assertThat(after.getVersion()).isEqualTo(before.getVersion());
        assertThat(after.getDataConclusao()).isEqualTo(before.getDataConclusao());
        reviewAll(owner,id);
        command(owner,id,"relatorio").andExpect(status().isOk()).andExpect(jsonPath("$.status").value("RELATORIO_DISPONIVEL"));
    }
    @Test void repeticaoPreservaDataDocumentoVersaoEQuantidadeDeFotos() throws Exception {
        var owner=user();var v=analyzed(owner);long id=v.get("id").longValue();reviewAll(owner,id);
        var first=json(command(owner,id,"relatorio").andExpect(status().isOk()));var before=inspections.findById(id).orElseThrow();
        var repeated=json(command(owner,id,"relatorio").andExpect(status().isOk()));var after=inspections.findById(id).orElseThrow();
        assertThat(repeated).isEqualTo(first);assertThat(after.getDataConclusao()).isEqualTo(before.getDataConclusao());
        assertThat(after.getVersion()).isEqualTo(before.getVersion());assertThat(after.getPreLaudoIa()).isEqualTo(before.getPreLaudoIa());
        assertThat(after.getImagens()).hasSize(1);assertThat(after.getStatus()).isEqualTo(VistoriaStatus.RELATORIO_DISPONIVEL);
    }
    @ParameterizedTest @EnumSource(value=VistoriaStatus.class,mode=EnumSource.Mode.EXCLUDE,names={"REVISAO_PENDENTE","RELATORIO_DISPONIVEL"})
    void outroEstadoRetorna409SemAlteracao(VistoriaStatus state) throws Exception {
        var owner=user();var v=create(owner);long id=v.get("id").longValue();mutate(id,s->{s.setStatus(state);s.setDataConclusao(LocalDateTime.of(2026,1,1,12,0));});
        var before=inspections.findById(id).orElseThrow();command(owner,id,"relatorio").andExpect(status().isConflict()).andExpect(jsonPath("$.status").value(409));
        var after=inspections.findById(id).orElseThrow();assertThat(after.getStatus()).isEqualTo(state);assertThat(after.getVersion()).isEqualTo(before.getVersion());
        assertThat(after.getDataConclusao()).isEqualTo(before.getDataConclusao());assertThat(after.getPreLaudoIa()).isEqualTo(before.getPreLaudoIa());
    }
    @Test void donoAusenciaEJwtSaoValidadosSemFormalizar() throws Exception {
        var owner=user();var v=analyzed(owner);long id=v.get("id").longValue();var before=inspections.findById(id).orElseThrow();
        command(user(),id,"relatorio").andExpect(status().isForbidden());
        command(owner,Long.MAX_VALUE,"relatorio").andExpect(status().isNotFound());
        mvc.perform(post("/api/vistorias/"+id+"/relatorio")).andExpect(status().isUnauthorized());
        var after=inspections.findById(id).orElseThrow();assertThat(after.getStatus()).isEqualTo(VistoriaStatus.REVISAO_PENDENTE);assertThat(after.getVersion()).isEqualTo(before.getVersion());
    }
    @Test void corridaTemUmSucessoEUmConflitoESoUmaMudancaDeVersao() throws Exception {
        var owner=user();var v=analyzed(owner);long id=v.get("id").longValue();reviewAll(owner,id);var before=inspections.findById(id).orElseThrow();
        assertThat(concurrent(owner,id,"relatorio")).containsExactlyInAnyOrder(200,409);
        var after=inspections.findById(id).orElseThrow();assertThat(after.getVersion()).isEqualTo(before.getVersion()+1);
        assertThat(after.getStatus()).isEqualTo(VistoriaStatus.RELATORIO_DISPONIVEL);assertThat(after.getPreLaudoIa()).isEqualTo(before.getPreLaudoIa());
        var finalState=json(read(owner,id));assertThat(json(command(owner,id,"relatorio").andExpect(status().isOk()))).isEqualTo(finalState);
    }

    @Test void vistoriaSoComSujeiraPodeSerFormalizadaSemRespostas() throws Exception {
        var owner = user();
        var v = analyzed(owner);
        long id = v.get("id").longValue();
        var document = mapper.readTree(inspections.findById(id).orElseThrow().getPreLaudoIa());
        var finding = (com.fasterxml.jackson.databind.node.ObjectNode) document.get("images").get(0).get("findings").get(0);
        finding.put("description", "Acúmulo de poeira e resíduos de obra no piso.");
        finding.put("area", "Piso");
        finding.put("categoryCode", "LIMPEZA_OBRA");
        var envNode = (com.fasterxml.jackson.databind.node.ObjectNode) document.get("environments").get(0);
        envNode.put("result", "APROVADO");
        ((com.fasterxml.jackson.databind.node.ObjectNode) document).put("overallResult", "APROVADO");
        mutate(id, s -> s.setPreLaudoIa(document.toString()));

        // Sem reviewAll: formalização de vistoria que só tem sujeira deve ser aprovada
        command(owner, id, "relatorio").andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RELATORIO_DISPONIVEL"));
        assertThat(inspections.findById(id).orElseThrow().getStatus())
                .isEqualTo(VistoriaStatus.RELATORIO_DISPONIVEL);
    }

    @Test void consultaVistoriaTrazApontamentosELimpezaPendente() throws Exception {
        var owner = user();
        var v = analyzed(owner);
        long id = v.get("id").longValue();
        var document = mapper.readTree(inspections.findById(id).orElseThrow().getPreLaudoIa());
        var finding = (com.fasterxml.jackson.databind.node.ObjectNode) document.get("images").get(0).get("findings").get(0);
        finding.put("description", "Acúmulo de poeira e resíduos no piso.");
        finding.put("area", "Piso");
        finding.put("categoryCode", "LIMPEZA_OBRA");
        var envNode = (com.fasterxml.jackson.databind.node.ObjectNode) document.get("environments").get(0);
        envNode.put("result", "APROVADO");
        ((com.fasterxml.jackson.databind.node.ObjectNode) document).put("overallResult", "APROVADO");
        mutate(id, s -> s.setPreLaudoIa(document.toString()));

        var response = json(read(owner, id));
        assertThat(response.path("apontamentos").isArray()).isTrue();
        assertThat(response.path("limpezaPendente").isArray()).isTrue();
        assertThat(response.path("limpezaPendente")).hasSize(1);
        assertThat(response.path("limpezaPendente").get(0).path("elementos").get(0).asText()).isEqualTo("PISO_RODAPE");
    }
}
