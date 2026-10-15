package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.vistoria.domain.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class ReaberturaVistoriaIntegrationTest extends RelatorioIntegrationSupport {
    @ParameterizedTest @EnumSource(value=VistoriaStatus.class,names={"REVISAO_PENDENTE","FALHA_IA"})
    void reabreEstadosElegiveisPreservandoFotosEAnalisesEManifestacoes(VistoriaStatus state) throws Exception {
        var owner=user();var v=analyzed(owner);long id=v.get("id").longValue();long imageId=v.get("imagens").get(0).get("id").longValue();
        mvc.perform(put("/api/vistorias/"+id+"/revisao").header("Authorization",bearer(owner)).contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsBytes(Map.of("imagemId",imageId,"indiceAchado",0,"decisao","CONTESTO","contexto","É uma sombra"))))
                .andExpect(status().isOk());
        mutate(id,s->s.setStatus(state));var before=inspections.findById(id).orElseThrow();var imageBefore=before.getImagens().get(0);
        assertThat(before.getPreLaudoIa()).isNotBlank();assertThat(before.getRevisaoUsuario()).isNotBlank();assertThat(imageBefore.getAnaliseJson()).isNotBlank();
        byte[] bytesBefore=mvc.perform(get("/api/vistorias/"+id+"/imagens/"+imageId+"/conteudo").header("Authorization",bearer(owner)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        var result=json(command(owner,id,"reabrir").andExpect(status().isOk()).andExpect(jsonPath("$.status").value("EM_RASCUNHO")));
        var after=inspections.findById(id).orElseThrow();assertThat(after.getStatus()).isEqualTo(VistoriaStatus.EM_RASCUNHO);
        assertThat(after.getPreLaudoIa()).isNull();assertThat(after.getDataConclusao()).isNull();
        assertThat(after.getRevisaoUsuario()).isEqualTo(before.getRevisaoUsuario());
        assertThat(after.getVersion()).isEqualTo(before.getVersion()+1);assertThat(result.get("manifestacoes")).hasSize(1);assertThat(result.get("analiseIa").isNull()).isTrue();
        assertThat(after.getImagens()).hasSize(1);var imageAfter=after.getImagens().get(0);
        assertThat(imageAfter.getId()).isEqualTo(imageBefore.getId());assertThat(imageAfter.getUrl()).isEqualTo(imageBefore.getUrl());
        assertThat(imageAfter.getProtocoloItem()).isEqualTo(imageBefore.getProtocoloItem());assertThat(imageAfter.getDataUpload()).isEqualTo(imageBefore.getDataUpload());
        assertThat(imageAfter.getStatusAnalise()).isEqualTo(StatusAnaliseImagem.CONCLUIDA);assertThat(imageAfter.getAnaliseJson()).isEqualTo(imageBefore.getAnaliseJson());
        assertThat(mvc.perform(get("/api/vistorias/"+id+"/imagens/"+imageId+"/conteudo").header("Authorization",bearer(owner)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray()).isEqualTo(bytesBefore);
        assertThat(ia.calls(id)).isEqualTo(1);
    }
    @Test void reaberturaEmRelatorioFormalizadoRetorna409ReportFinalizedENaoAlteraNada() throws Exception {
        var owner=user();var v=analyzed(owner);long id=v.get("id").longValue();
        mutate(id,s->s.setStatus(VistoriaStatus.RELATORIO_DISPONIVEL));
        var before=inspections.findById(id).orElseThrow();
        command(owner,id,"reabrir")
                .andExpect(status().isConflict())
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.type").value("urn:vistoria:problem:report-finalized"))
                .andExpect(jsonPath("$.detail").value("Este relatório já foi formalizado e não pode mais ser alterado."));
        var after=inspections.findById(id).orElseThrow();
        assertThat(after.getStatus()).isEqualTo(VistoriaStatus.RELATORIO_DISPONIVEL);
        assertThat(after.getVersion()).isEqualTo(before.getVersion());
    }
    @ParameterizedTest @EnumSource(value=VistoriaStatus.class,mode=EnumSource.Mode.EXCLUDE,names={"REVISAO_PENDENTE","RELATORIO_DISPONIVEL","FALHA_IA"})
    void estadoInelegivelNaoPerdeFotosNemVersao(VistoriaStatus state) throws Exception {
        var owner=user();var v=create(owner);long id=v.get("id").longValue();long image=seedImage(v,0,CategoriaEvidencia.VISAO_GERAL);mutate(id,s->s.setStatus(state));
        var before=inspections.findById(id).orElseThrow();var bytes=storage.load(before.getImagens().get(0).getUrl()).resource().getInputStream().readAllBytes();
        command(owner,id,"reabrir").andExpect(status().isConflict());var after=inspections.findById(id).orElseThrow();
        assertThat(after.getStatus()).isEqualTo(state);assertThat(after.getVersion()).isEqualTo(before.getVersion());assertThat(after.getImagens()).hasSize(1);
        assertThat(after.getImagens().get(0).getId()).isEqualTo(image);assertThat(storage.load(after.getImagens().get(0).getUrl()).resource().getInputStream().readAllBytes()).isEqualTo(bytes);
    }
    @Test void donoJwtEAusenciaNaoReabrem() throws Exception {
        var owner=user();var v=analyzed(owner);long id=v.get("id").longValue();var before=inspections.findById(id).orElseThrow();
        command(user(),id,"reabrir").andExpect(status().isForbidden());
        command(owner,Long.MAX_VALUE,"reabrir").andExpect(status().isNotFound());mvc.perform(post("/api/vistorias/"+id+"/reabrir")).andExpect(status().isUnauthorized());
        var after=inspections.findById(id).orElseThrow();assertThat(after.getStatus()).isEqualTo(VistoriaStatus.REVISAO_PENDENTE);
        assertThat(after.getPreLaudoIa()).isEqualTo(before.getPreLaudoIa());assertThat(after.getVersion()).isEqualTo(before.getVersion());
    }
    @Test void reaberturaConcorrenteTemUm200EUm409SemDuplicarEfeitos() throws Exception {
        var owner=user();var v=analyzed(owner);long id=v.get("id").longValue();var before=inspections.findById(id).orElseThrow();
        assertThat(concurrent(owner,id,"reabrir")).containsExactlyInAnyOrder(200,409);var after=inspections.findById(id).orElseThrow();
        assertThat(after.getVersion()).isEqualTo(before.getVersion()+1);assertThat(after.getStatus()).isEqualTo(VistoriaStatus.EM_RASCUNHO);
        assertThat(after.getImagens().stream().map(ImagemVistoria::getId)).containsExactlyElementsOf(before.getImagens().stream().map(ImagemVistoria::getId).toList());
        assertThat(after.getImagens().get(0).getStatusAnalise()).isEqualTo(StatusAnaliseImagem.CONCLUIDA);
        assertThat(after.getImagens().get(0).getAnaliseJson()).isNotBlank();
        assertThat(after.getPreLaudoIa()).isNull();assertThat(ia.calls(id)).isEqualTo(1);
    }
    @Test void novasFotosEReanalisePreservamResultadosERevisaoAnterior() throws Exception {
        var owner=user();var v=analyzed(owner);long id=v.get("id").longValue();String original=inspections.findById(id).orElseThrow().getPreLaudoIa();
        long imageId=v.get("imagens").get(0).get("id").longValue();
        mvc.perform(put("/api/vistorias/"+id+"/revisao").header("Authorization",bearer(owner)).contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsBytes(Map.of("imagemId",imageId,"indiceAchado",0,"decisao","CONTESTO","contexto","É uma sombra"))))
                .andExpect(status().isOk());
        var revisaoBefore=inspections.findById(id).orElseThrow().getRevisaoUsuario();
        command(owner,id,"reabrir").andExpect(status().isOk());
        var uploaded=json(mvc.perform(multipart("/api/vistorias/"+id+"/imagens")
                .file(new MockMultipartFile("file","new.png","image/png",photo())).param("ambienteId",v.get("ambientes").get(1).get("id").asText())
                .param("categoria","VISAO_GERAL").header("Authorization",bearer(owner))).andExpect(status().isOk()));
        long newImage=uploaded.get("imagens").get(1).get("id").longValue();
        await(()->inspections.findById(id).orElseThrow().getImagens().stream().filter(i->i.getId()==newImage).findFirst().orElseThrow().getStatusAnalise()==StatusAnaliseImagem.CONCLUIDA);
        submit(owner,id,false).andExpect(status().isAccepted());await(()->inspections.findById(id).orElseThrow().getStatus()==VistoriaStatus.REVISAO_PENDENTE);
        var after=inspections.findById(id).orElseThrow();assertThat(after.getImagens()).hasSize(2);
        assertThat(after.getRevisaoUsuario()).isEqualTo(revisaoBefore);
        assertThat(after.getPreLaudoIa()).isNotEqualTo(original);assertThat(mapper.readTree(after.getPreLaudoIa()).get("images")).hasSize(2);
        assertThat(after.getImagens()).allSatisfy(image->{assertThat(image.getAnaliseJson()).isNotBlank();assertThat(image.getStatusAnalise()).isEqualTo(StatusAnaliseImagem.CONCLUIDA);});
        assertThat(ia.calls(id)).isEqualTo(2);
    }

    @Test void reaberturaPreservaComplementoEFotosVinculadas() throws Exception {
        var owner=user();var v=analyzed(owner);long id=v.get("id").longValue();long origem=v.get("imagens").get(0).get("id").longValue();
        long detalhe=seedImage(v,0,CategoriaEvidencia.DETALHE);
        var complemento=seedComplemento(id,origem,detalhe);
        command(owner,id,"reabrir").andExpect(status().isOk());
        var salvo=complementoRepository.findById(complemento.toString()).orElseThrow();
        assertThat(salvo.getImagemOrigem().getId()).isEqualTo(origem);assertThat(salvo.getImagemDetalhe().getId()).isEqualTo(detalhe);
        assertThat(inspections.findById(id).orElseThrow().getImagens()).hasSize(2);
    }
}
