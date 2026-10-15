package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.usuario.domain.*;
import br.com.vistoriapredial.vistoria.domain.*;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.nio.file.*;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class DownloadRelatorioIntegrationTest extends RelatorioIntegrationSupport {
    ResultActions download(Usuario owner,long id) throws Exception {
        return mvc.perform(get("/api/vistorias/"+id+"/relatorio/pdf").header("Authorization",bearer(owner)));
    }
    String text(PDDocument doc) throws Exception { return new PDFTextStripper().getText(doc).replaceAll("\\s+"," "); }
    List<BufferedImage> images(PDDocument doc) throws Exception {
        var result=new ArrayList<BufferedImage>();
        for(var page:doc.getPages())for(var name:page.getResources().getXObjectNames()) {
            var object=page.getResources().getXObject(name);if(object instanceof PDImageXObject img)result.add(img.getImage());
        }
        return result;
    }
    int pixels(BufferedImage image,Color target,int tolerance) {
        int total=0;for(int y=0;y<image.getHeight();y++)for(int x=0;x<image.getWidth();x++) {
            var c=new Color(image.getRGB(x,y));
            if(Math.abs(c.getRed()-target.getRed())<tolerance && Math.abs(c.getGreen()-target.getGreen())<tolerance && Math.abs(c.getBlue()-target.getBlue())<tolerance)total++;
        }return total;
    }
    @Test void downloadParsavelContemDadosManifestacaoFotoRecorteEMarcacao() throws Exception {
        var owner=user();var v=analyzed(owner);long id=v.get("id").longValue();long image=v.get("imagens").get(0).get("id").longValue();
        mvc.perform(put("/api/vistorias/"+id+"/revisao").header("Authorization",bearer(owner)).contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsBytes(Map.of("imagemId",image,"indiceAchado",0,"decisao","CONTESTO","contexto","Contexto da foto original"))))
                .andExpect(status().isOk());
        command(owner,id,"relatorio").andExpect(status().isOk());
        byte[] bytes=download(owner,id).andExpect(status().isOk()).andExpect(content().contentType(MediaType.APPLICATION_PDF))
                .andExpect(header().string("Content-Disposition","attachment; filename=\"vistoria-"+id+".pdf\""))
                .andReturn().getResponse().getContentAsByteArray();
        try(var pdf=Loader.loadPDF(bytes)) {
            assertThat(pdf.getNumberOfPages()).isPositive();
            assertThat(text(pdf)).contains("Rua da fixture, 123","SALA","COZINHA","Linha fina no revestimento","Topo da parede","Checar",
                    "Relatório formalizado","Contexto da foto original","Contestado","Solicitar avaliação presencial");
            // T11: recorte quadrado no card + foto inteira (proporção original 300x500) no atlas.
            var embedded=images(pdf);assertThat(embedded).hasSize(2);
            var crop=embedded.stream().filter(i->i.getWidth()==i.getHeight()).findFirst().orElseThrow();
            assertThat(embedded).anySatisfy(i->assertThat((double)i.getWidth()/i.getHeight()).isCloseTo(0.6,org.assertj.core.data.Offset.offset(0.02)));
            assertThat(pixels(crop,new Color(230,120,20),45)).as("achado laranja próximo ao topo preservado no recorte").isGreaterThan(30);
            assertThat(pixels(crop,new Color(250,204,21),45)).as("borda amarela incorporada nos pixels do PDF").isGreaterThan(15);
            assertThat(text(pdf)).doesNotContain(UPLOADS.toString(),"storagePath","fixture-local");
        }
    }
    @Test void recomendacaoLongaEEscapadaCabeNoPdfRenderizado() throws Exception {
        var owner=user();var v=analyzed(owner);long id=v.get("id").longValue();
        String recommendation="Inspecionar <teto> & parede. "+"Solicitar avaliação presencial e acompanhar a evolução da fissura. ".repeat(9)+"Fim da orientação.";
        var document=mapper.readTree(inspections.findById(id).orElseThrow().getPreLaudoIa());
        ((ObjectNode)document.get("images").get(0).get("findings").get(0)).put("recommendation",recommendation);
        mutate(id,s->s.setPreLaudoIa(document.toString()));reviewAll(owner,id);command(owner,id,"relatorio").andExpect(status().isOk());
        byte[] bytes=download(owner,id).andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        Path samples=Path.of("target","fase4-pdf");Files.createDirectories(samples);Files.write(samples.resolve("relatorio-longo.pdf"),bytes);
        try(var pdf=Loader.loadPDF(bytes)) {
            assertThat(text(pdf)).contains(recommendation);assertThat(pdf.getNumberOfPages()).isBetween(1,3);
            var renderer=new PDFRenderer(pdf);
            for(int page=0;page<pdf.getNumberOfPages();page++) {
                var rendered=renderer.renderImageWithDPI(page,120);assertThat(rendered.getWidth()).isGreaterThan(800);
                ImageIO.write(rendered,"png",samples.resolve("relatorio-longo-"+(page+1)+".png").toFile());
            }
            assertThat(images(pdf)).hasSize(2);
        }
    }
    @Test void fotoIndisponivelPreservaTextoSemInventarFigura() throws Exception {
        var owner=user();var v=analyzed(owner);long id=v.get("id").longValue();
        reviewAll(owner,id);var stored=inspections.findById(id).orElseThrow();
        storage.delete(stored.getImagens().get(0).getUrl());
        command(owner,id,"relatorio").andExpect(status().isOk());
        try(var pdf=Loader.loadPDF(download(owner,id).andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray())) {
            assertThat(text(pdf)).contains("Linha fina no revestimento","SALA","Solicitar avaliação presencial");assertThat(images(pdf)).isEmpty();
        }
        assertThat(inspections.findById(id).orElseThrow().getPreLaudoIa()).isEqualTo(stored.getPreLaudoIa());
    }
    @ParameterizedTest @EnumSource(value=VistoriaStatus.class,mode=EnumSource.Mode.EXCLUDE,names={"RELATORIO_DISPONIVEL"})
    void pdfForaDoRelatorioFormalizadoRetorna409SemDocumento(VistoriaStatus state) throws Exception {
        var owner=user();var v=create(owner);long id=v.get("id").longValue();mutate(id,s->s.setStatus(state));
        download(owner,id).andExpect(status().isConflict())
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.type").value("urn:vistoria:problem:report-not-formalized"))
                .andExpect(jsonPath("$.status").value(409));
    }
    @ParameterizedTest @ValueSource(strings={"ausente","nula"})
    void achadoLegadoUsaAmbienteDaFotoSemInventarRecomendacao(String scenario) throws Exception {
        var owner=user();var v=analyzed(owner);long id=v.get("id").longValue();
        String path=inspections.findById(id).orElseThrow().getImagens().get(0).getUrl();
        var finding=new LinkedHashMap<String,Object>();finding.put("description","Achado legado na sala");finding.put("area","parede");
        if(scenario.equals("nula"))finding.put("recommendation",null);
        String legacy=mapper.writeValueAsString(Map.of("version",1,"images",List.of(Map.of("storagePath",path,
                "imageQuality",Map.of("usable",true,"issues",List.of()),"limitations",List.of(),"areas",List.of(finding)))));
        mutate(id,s->s.setPreLaudoIa(legacy));reviewAll(owner,id);command(owner,id,"relatorio").andExpect(status().isOk());
        try(var pdf=Loader.loadPDF(download(owner,id).andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray())) {
            assertThat(text(pdf)).contains("Achado legado na sala","1 apontamento","SALA")
                    .doesNotContain("Sem apontamentos nesta área","RECOMENDAÇÃO","null","1 apontamentos");
            // Recorte do card + foto inteira no atlas (T11).
            assertThat(images(pdf)).hasSize(2);
        }
    }
    @Test void outroClienteAusenciaEJwtNaoRevelamPdf() throws Exception {
        var owner=user();var v=analyzed(owner);long id=v.get("id").longValue();
        download(user(),id).andExpect(status().isForbidden()).andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("Rua da fixture"))));
        download(owner,Long.MAX_VALUE).andExpect(status().isNotFound());
        mvc.perform(get("/api/vistorias/"+id+"/relatorio/pdf")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/vistorias/"+id+"/relatorio/pdf").header("Authorization","Bearer invalido")).andExpect(status().isUnauthorized());
    }
}
