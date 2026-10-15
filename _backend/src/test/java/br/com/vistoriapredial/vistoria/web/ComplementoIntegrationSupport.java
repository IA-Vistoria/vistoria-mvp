package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.vistoria.application.analysis.ReferenciaAchado;
import br.com.vistoriapredial.vistoria.application.analysis.ReferenciaAchadoFactory;
import br.com.vistoriapredial.vistoria.domain.ImagemVistoria;
import br.com.vistoriapredial.vistoria.persistence.ComplementoFotograficoRepository;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.ResultActions;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.file.Files;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Cenário comum dos testes do complemento fotográfico: vistoria analisada, flag ligada e provider com comparação. */
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:complemento-c02;MODE=Oracle;DB_CLOSE_DELAY=-1",
        "app.captura.complemento.enabled=true"})
abstract class ComplementoIntegrationSupport extends RelatorioIntegrationSupport {

    @Autowired ReferenciaAchadoFactory referencias;
    @Autowired ComplementoFotograficoRepository complementos;

    record Cenario(Usuario dono, long vistoriaId, long ambienteId, ReferenciaAchado origem) {}

    Cenario cenario() throws Exception {
        Usuario dono = user();
        JsonNode v = analyzed(dono);
        long id = v.get("id").longValue();
        ImagemVistoria origem = inspections.findById(id).orElseThrow().getImagens().get(0);
        return new Cenario(dono, id, origem.getAmbiente().getId(), referencias.criar(origem, 0));
    }

    byte[] detalhe(int largura) throws Exception {
        var imagem = new BufferedImage(largura, 400, BufferedImage.TYPE_INT_RGB);
        var g = imagem.createGraphics();
        g.setColor(new Color(240, 240, 240)); g.fillRect(0, 0, largura, 400);
        g.setColor(new Color(200, 80, 20)); g.fillRect(10, 10, 80, 20);
        g.dispose();
        var out = new ByteArrayOutputStream();
        ImageIO.write(imagem, "png", out);
        return out.toByteArray();
    }

    ResultActions enviar(Usuario quem, long vistoriaId, long ambienteId, ReferenciaAchado ref, Long version,
            UUID solicitacao, byte[] arquivo) throws Exception {
        return mvc.perform(multipart("/api/vistorias/" + vistoriaId + "/complementos")
                .file(new MockMultipartFile("file", "detalhe.png", "image/png", arquivo))
                .param("ambienteId", String.valueOf(ambienteId))
                .param("imagemOrigemId", String.valueOf(ref.imagemId()))
                .param("indiceAchado", String.valueOf(ref.indiceAchado()))
                .param("analiseHash", ref.analiseHash())
                .param("version", String.valueOf(version))
                .param("solicitacaoId", solicitacao.toString())
                .header("Authorization", bearer(quem)));
    }

    ResultActions enviar(Cenario c, UUID solicitacao, byte[] arquivo) throws Exception {
        long version = inspections.findById(c.vistoriaId()).orElseThrow().getVersion();
        return enviar(c.dono(), c.vistoriaId(), c.ambienteId(), c.origem(), version, solicitacao, arquivo);
    }

    long arquivos() throws Exception {
        try (var paths = Files.list(UPLOADS)) { return paths.count(); }
    }

    /** Cria o complemento pela API (201) e devolve o JSON da resposta. */
    JsonNode criarComplemento(Cenario c, byte[] arquivo) throws Exception {
        return json(enviar(c, UUID.randomUUID(), arquivo).andExpect(status().isCreated()));
    }
}
