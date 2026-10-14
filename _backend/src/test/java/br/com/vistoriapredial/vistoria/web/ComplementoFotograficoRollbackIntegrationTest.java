package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.vistoria.application.analysis.ReferenciaAchadoFactory;
import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import br.com.vistoriapredial.vistoria.persistence.ComplementoFotograficoRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.TestPropertySource;

import java.nio.file.Files;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Falha ao gravar o complemento desfaz foto, reabertura e arquivo: o pré-laudo e as respostas ficam intactos. */
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:complemento-rollback;MODE=Oracle;DB_CLOSE_DELAY=-1",
        "app.captura.complemento.enabled=true"})
class ComplementoFotograficoRollbackIntegrationTest extends RelatorioIntegrationSupport {

    @Autowired ReferenciaAchadoFactory referencias;
    @SpyBean ComplementoFotograficoRepository repositorioComFalha;

    @Test
    void falhaAoGravarOComplementoDesfazTudoECompensaOArquivo() throws Exception {
        var dono = user();
        var v = analyzed(dono);
        long id = v.get("id").longValue();
        var origem = inspections.findById(id).orElseThrow().getImagens().get(0);
        var ref = referencias.criar(origem, 0);
        long ambiente = origem.getAmbiente().getId();
        var antes = inspections.findById(id).orElseThrow();
        long arquivosAntes;
        try (var paths = Files.list(UPLOADS)) { arquivosAntes = paths.count(); }
        doThrow(new IllegalStateException("falha simulada")).when(repositorioComFalha).saveAndFlush(any());

        mvc.perform(multipart("/api/vistorias/" + id + "/complementos")
                .file(new MockMultipartFile("file", "d.png", "image/png", photo()))
                .param("ambienteId", String.valueOf(ambiente))
                .param("imagemOrigemId", String.valueOf(ref.imagemId()))
                .param("indiceAchado", "0")
                .param("analiseHash", ref.analiseHash())
                .param("version", String.valueOf(antes.getVersion()))
                .param("solicitacaoId", UUID.randomUUID().toString())
                .header("Authorization", bearer(dono)))
                .andExpect(status().is5xxServerError());

        var depois = inspections.findById(id).orElseThrow();
        long arquivosDepois;
        try (var paths = Files.list(UPLOADS)) { arquivosDepois = paths.count(); }
        assertThat(arquivosDepois).isEqualTo(arquivosAntes);
        assertThat(depois.getStatus()).isEqualTo(VistoriaStatus.REVISAO_PENDENTE);
        assertThat(depois.getPreLaudoIa()).isEqualTo(antes.getPreLaudoIa());
        assertThat(depois.getRevisaoUsuario()).isEqualTo(antes.getRevisaoUsuario());
        assertThat(depois.getImagens()).hasSize(1);
        assertThat(depois.getVersion()).isEqualTo(antes.getVersion());
    }
}
