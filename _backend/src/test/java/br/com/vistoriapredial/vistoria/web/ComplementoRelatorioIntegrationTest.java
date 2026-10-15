package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem;
import com.fasterxml.jackson.databind.JsonNode;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** C11 ponta a ponta: formalizar com complemento gera o PDF uma vez; baixar de novo não recalcula nada. */
class ComplementoRelatorioIntegrationTest extends ComplementoIntegrationSupport {

    @Test
    void formalizaComComparacaoEBaixaDuasVezesComOMesmoHashSemNovaChamadaAoProvider() throws Exception {
        Cenario c = cenario();
        JsonNode criado = criarComplemento(c, detalhe(320));
        UUID id = UUID.fromString(criado.get("id").asText());
        await(() -> complementoRepository.findById(id.toString()).orElseThrow().getStatus() == StatusAnaliseImagem.CONCLUIDA);
        submit(c.dono(), c.vistoriaId(), true).andExpect(status().isAccepted());
        await(() -> inspections.findById(c.vistoriaId()).orElseThrow().getStatus()
                == br.com.vistoriapredial.vistoria.domain.VistoriaStatus.REVISAO_PENDENTE);
        JsonNode revisao = json(read(c.dono(), c.vistoriaId()).andExpect(status().isOk()));
        JsonNode apontamento = revisao.get("apontamentos").get(0);
        java.util.List<Map<String, Object>> membros = new java.util.ArrayList<>();
        apontamento.get("membros").forEach(m -> membros.add(Map.of(
                "imagemId", m.get("imagemId").longValue(), "indiceAchado", m.get("indiceAchado").intValue())));
        mvc.perform(put("/api/vistorias/" + c.vistoriaId() + "/revisao/lote").header("Authorization", bearer(c.dono()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("membros", membros, "decisao", "CONCORDO",
                                "complementoId", id.toString()))))
                .andExpect(status().isOk());

        command(c.dono(), c.vistoriaId(), "relatorio").andExpect(status().isOk());
        var formalizada = inspections.findById(c.vistoriaId()).orElseThrow();
        String hashFormalizado = formalizada.getRelatorioPdfSha256();
        assertThat(hashFormalizado).isNotBlank();

        byte[] primeiro = mvc.perform(get("/api/vistorias/" + c.vistoriaId() + "/relatorio/pdf").header("Authorization", bearer(c.dono())))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        // mudança no ambiente entre downloads: o PDF persistido não é regenerado
        ia.comparador = s -> { throw new IllegalStateException("não deveria comparar de novo"); };
        byte[] segundo = mvc.perform(get("/api/vistorias/" + c.vistoriaId() + "/relatorio/pdf").header("Authorization", bearer(c.dono())))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();

        assertThat(sha256(primeiro)).isEqualTo(hashFormalizado);
        assertThat(sha256(segundo)).isEqualTo(hashFormalizado);
        assertThat(ia.comparacoes(id)).isEqualTo(1);
        String texto;
        try (var documento = Loader.loadPDF(primeiro)) {
            texto = new PDFTextStripper().getText(documento).replaceAll("\\s+", " ");
        }
        assertThat(texto).contains("Evidências deste ponto", "Comparação das fotos", "O detalhe reforça o indício nas fotos", "Limitações");
        assertThat(texto).contains("Manifestação do cliente");
    }

    private String sha256(byte[] bytes) throws Exception {
        return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
    }
}
