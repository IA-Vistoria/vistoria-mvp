package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.vistoria.application.analysis.ReferenciaAchado;
import br.com.vistoriapredial.vistoria.application.analysis.ReferenciaAchadoFactory;
import br.com.vistoriapredial.vistoria.domain.CategoriaEvidencia;
import br.com.vistoriapredial.vistoria.domain.ImagemVistoria;
import br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem;
import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import br.com.vistoriapredial.vistoria.persistence.ComplementoFotograficoRepository;
import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.ResultActions;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.file.Files;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** C02: envio, replay, leitura e segurança do complemento fotográfico ligado a um achado. */
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:complemento-c02;MODE=Oracle;DB_CLOSE_DELAY=-1",
        "app.captura.complemento.enabled=true"})
class ComplementoFotograficoIntegrationTest extends RelatorioIntegrationSupport {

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

    @Test
    void envioEmRevisaoReabreNoMesmoCommitEPreservaRespostasEOriginal() throws Exception {
        Cenario c = cenario();
        mvc.perform(put("/api/vistorias/" + c.vistoriaId() + "/revisao").header("Authorization", bearer(c.dono()))
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsBytes(Map.of("imagemId", c.origem().imagemId(), "indiceAchado", 0,
                        "decisao", "CONTESTO", "contexto", "É uma sombra"))))
                .andExpect(status().isOk());
        var antes = inspections.findById(c.vistoriaId()).orElseThrow();
        long arquivosAntes = arquivos();
        UUID solicitacao = UUID.randomUUID();

        JsonNode corpo = json(enviar(c, solicitacao, detalhe(320))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.statusAnalise").value("PENDENTE"))
                .andExpect(jsonPath("$.solicitacaoId").value(solicitacao.toString()))
                .andExpect(jsonPath("$.vistoriaStatus").value("EM_RASCUNHO"))
                .andExpect(jsonPath("$.origem.imagemId").value(c.origem().imagemId()))
                .andExpect(jsonPath("$.origem.analiseHash").value(c.origem().analiseHash()))
                .andExpect(jsonPath("$.resultadoComparacao").doesNotExist())
                .andExpect(jsonPath("$.storagePath").doesNotExist())
                .andExpect(jsonPath("$.origemSnapshot").doesNotExist()));

        var depois = inspections.findById(c.vistoriaId()).orElseThrow();
        assertThat(depois.getStatus()).isEqualTo(VistoriaStatus.EM_RASCUNHO);
        assertThat(depois.getPreLaudoIa()).isNull();
        assertThat(depois.getRevisaoUsuario()).isEqualTo(antes.getRevisaoUsuario());
        assertThat(depois.getVersion()).isGreaterThan(antes.getVersion());
        assertThat(corpo.get("vistoriaVersion").longValue()).isEqualTo(depois.getVersion());
        assertThat(depois.getImagens()).hasSize(2);
        assertThat(arquivos()).isEqualTo(arquivosAntes + 1);

        var complemento = complementos.findByVistoriaIdOrderByDataCriacaoAscIdAsc(c.vistoriaId());
        assertThat(complemento).hasSize(1);
        var salvo = complemento.get(0);
        assertThat(salvo.getImagemOrigem().getId()).isEqualTo(c.origem().imagemId());
        var fotoDetalhe = depois.getImagens().stream()
                .filter(i -> i.getId().equals(salvo.getImagemDetalhe().getId())).findFirst().orElseThrow();
        assertThat(fotoDetalhe.getCategoria()).isEqualTo(CategoriaEvidencia.DETALHE);
        assertThat(fotoDetalhe.getAmbiente().getId()).isEqualTo(c.ambienteId());
        assertThat(salvo.getManifestacoesAnteriores()).isEqualTo(antes.getRevisaoUsuario()).contains("É uma sombra");
        assertThat(salvo.getOrigemSnapshot()).contains("FISSURA_APARENTE");
        assertThat(corpo.get("imagemDetalheId").longValue()).isEqualTo(salvo.getImagemDetalhe().getId());
        var origem = inspections.findById(c.vistoriaId()).orElseThrow().getImagens().stream()
                .filter(i -> i.getId().equals(c.origem().imagemId())).findFirst().orElseThrow();
        assertThat(origem.getStatusAnalise()).isEqualTo(StatusAnaliseImagem.CONCLUIDA);
        assertThat(origem.getAnaliseJson()).isNotBlank();
    }

    @Test
    void envioEmRascunhoNaoMudaOEstadoDaVistoria() throws Exception {
        Cenario c = cenario();
        mutate(c.vistoriaId(), s -> s.setStatus(VistoriaStatus.EM_RASCUNHO));

        enviar(c, UUID.randomUUID(), detalhe(310)).andExpect(status().isCreated())
                .andExpect(jsonPath("$.vistoriaStatus").value("EM_RASCUNHO"));

        assertThat(complementos.findByVistoriaIdOrderByDataCriacaoAscIdAsc(c.vistoriaId())).hasSize(1);
        assertThat(inspections.findById(c.vistoriaId()).orElseThrow().getImagens()).hasSize(2);
    }

    @ParameterizedTest
    @EnumSource(value = VistoriaStatus.class, names = {"AGUARDANDO_IA", "RELATORIO_DISPONIVEL", "FALHA_IA"})
    void estadoProibidoRetorna409AntesDeStorageEvento(VistoriaStatus estado) throws Exception {
        Cenario c = cenario();
        mutate(c.vistoriaId(), s -> s.setStatus(estado));
        long arquivosAntes = arquivos();
        int chamadas = ia.calls(c.vistoriaId());
        var antes = inspections.findById(c.vistoriaId()).orElseThrow();

        enviar(c, UUID.randomUUID(), detalhe(300)).andExpect(status().isConflict());

        var depois = inspections.findById(c.vistoriaId()).orElseThrow();
        assertThat(arquivos()).isEqualTo(arquivosAntes);
        assertThat(depois.getImagens()).hasSize(1);
        assertThat(depois.getStatus()).isEqualTo(estado);
        assertThat(depois.getPreLaudoIa()).isEqualTo(antes.getPreLaudoIa());
        assertThat(complementos.findByVistoriaIdOrderByDataCriacaoAscIdAsc(c.vistoriaId())).isEmpty();
        assertThat(ia.calls(c.vistoriaId())).isEqualTo(chamadas);
    }

    @Test
    void outroClienteNaoEnviaNemLeEPermaneceSemEfeito() throws Exception {
        Cenario c = cenario();
        long arquivosAntes = arquivos();
        Usuario intruso = user();
        long version = inspections.findById(c.vistoriaId()).orElseThrow().getVersion();

        enviar(intruso, c.vistoriaId(), c.ambienteId(), c.origem(), version, UUID.randomUUID(), detalhe(300))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/vistorias/" + c.vistoriaId() + "/complementos").header("Authorization", bearer(intruso)))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/vistorias/" + c.vistoriaId() + "/complementos")).andExpect(status().isUnauthorized());

        assertThat(arquivos()).isEqualTo(arquivosAntes);
        assertThat(inspections.findById(c.vistoriaId()).orElseThrow().getStatus())
                .isEqualTo(VistoriaStatus.REVISAO_PENDENTE);
    }

    @Test
    void referenciaInvalidaERejeitadaSemStorage() throws Exception {
        Cenario c = cenario();
        Cenario outra = cenario(); // origem de outra vistoria do mesmo dono não vale
        long arquivosAntes = arquivos();
        long version = inspections.findById(c.vistoriaId()).orElseThrow().getVersion();
        var ref = c.origem();

        // hash de outra análise: a pessoa viu algo diferente do que está salvo
        enviar(c.dono(), c.vistoriaId(), c.ambienteId(), new ReferenciaAchado(ref.imagemId(), 0, "0".repeat(64)),
                version, UUID.randomUUID(), detalhe(300))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("urn:vistoria:problem:complemento-conflict"));
        // índice inexistente, imagem inexistente e ambiente diferente da origem
        enviar(c.dono(), c.vistoriaId(), c.ambienteId(), new ReferenciaAchado(ref.imagemId(), 7, ref.analiseHash()),
                version, UUID.randomUUID(), detalhe(300)).andExpect(status().isUnprocessableEntity());
        enviar(c.dono(), c.vistoriaId(), c.ambienteId(), new ReferenciaAchado(Long.MAX_VALUE, 0, ref.analiseHash()),
                version, UUID.randomUUID(), detalhe(300)).andExpect(status().isUnprocessableEntity());
        long outroAmbiente = json(read(c.dono(), c.vistoriaId()).andExpect(status().isOk()))
                .get("ambientes").get(1).get("id").longValue();
        enviar(c.dono(), c.vistoriaId(), outroAmbiente, ref, version, UUID.randomUUID(), detalhe(300))
                .andExpect(status().isUnprocessableEntity());
        enviar(c.dono(), c.vistoriaId(), c.ambienteId(), outra.origem(), version, UUID.randomUUID(), detalhe(300))
                .andExpect(status().isUnprocessableEntity());

        assertThat(arquivos()).isEqualTo(arquivosAntes);
        assertThat(complementos.findByVistoriaIdOrderByDataCriacaoAscIdAsc(c.vistoriaId())).isEmpty();
        assertThat(inspections.findById(c.vistoriaId()).orElseThrow().getStatus())
                .isEqualTo(VistoriaStatus.REVISAO_PENDENTE);
    }

    @Test
    void versaoDesatualizadaRetorna409SemEfeito() throws Exception {
        Cenario c = cenario();
        long version = inspections.findById(c.vistoriaId()).orElseThrow().getVersion();
        long arquivosAntes = arquivos();

        enviar(c.dono(), c.vistoriaId(), c.ambienteId(), c.origem(), version - 1, UUID.randomUUID(), detalhe(300))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("urn:vistoria:problem:stale-inspection"));

        assertThat(arquivos()).isEqualTo(arquivosAntes);
        assertThat(inspections.findById(c.vistoriaId()).orElseThrow().getStatus())
                .isEqualTo(VistoriaStatus.REVISAO_PENDENTE);
    }

    @Test
    void arquivoInvalidoRetorna422SemReabrir() throws Exception {
        Cenario c = cenario();
        long version = inspections.findById(c.vistoriaId()).orElseThrow().getVersion();

        enviar(c.dono(), c.vistoriaId(), c.ambienteId(), c.origem(), version, UUID.randomUUID(), "não é imagem".getBytes())
                .andExpect(status().isUnprocessableEntity());

        var depois = inspections.findById(c.vistoriaId()).orElseThrow();
        assertThat(depois.getStatus()).isEqualTo(VistoriaStatus.REVISAO_PENDENTE);
        assertThat(depois.getPreLaudoIa()).isNotBlank();
        assertThat(depois.getImagens()).hasSize(1);
    }

    @Test
    void cotaDoAmbienteRetorna422SemReabrir() throws Exception {
        Cenario c = cenario();
        mutate(c.vistoriaId(), s -> {
            var ambiente = s.getAmbientes().get(0);
            for (int i = 0; i < 29; i++) {
                s.getImagens().add(new ImagemVistoria(s, ambiente, CategoriaEvidencia.DETALHE,
                        "ausente-" + UUID.randomUUID() + ".png", LocalDateTime.now()));
            }
        });
        long arquivosAntes = arquivos();

        enviar(c, UUID.randomUUID(), detalhe(300)).andExpect(status().isUnprocessableEntity());

        assertThat(arquivos()).isEqualTo(arquivosAntes);
        assertThat(inspections.findById(c.vistoriaId()).orElseThrow().getStatus())
                .isEqualTo(VistoriaStatus.REVISAO_PENDENTE);
    }

    @Test
    void replayComMesmaChaveEArquivoDevolve200SemNovaFotoNemReabertura() throws Exception {
        Cenario c = cenario();
        UUID solicitacao = UUID.randomUUID();
        byte[] arquivo = detalhe(330);
        JsonNode primeiro = json(enviar(c, solicitacao, arquivo).andExpect(status().isCreated()));
        long arquivosAntes = arquivos();
        var depoisDoPrimeiro = inspections.findById(c.vistoriaId()).orElseThrow();

        // mesmo com a versão mudada pelo próprio envio, o replay devolve o mesmo registro
        JsonNode replay = json(enviar(c.dono(), c.vistoriaId(), c.ambienteId(), c.origem(), 0L, solicitacao, arquivo)
                .andExpect(status().isOk()));

        assertThat(replay.get("id").asText()).isEqualTo(primeiro.get("id").asText());
        assertThat(replay.get("imagemDetalheId").longValue()).isEqualTo(primeiro.get("imagemDetalheId").longValue());
        assertThat(arquivos()).isEqualTo(arquivosAntes);
        assertThat(complementos.findByVistoriaIdOrderByDataCriacaoAscIdAsc(c.vistoriaId())).hasSize(1);
        var depois = inspections.findById(c.vistoriaId()).orElseThrow();
        assertThat(depois.getImagens()).hasSize(2);
        assertThat(depois.getVersion()).isEqualTo(depoisDoPrimeiro.getVersion());
    }

    @Test
    void mesmaChaveComOutroArquivoRetorna409() throws Exception {
        Cenario c = cenario();
        UUID solicitacao = UUID.randomUUID();
        enviar(c, solicitacao, detalhe(330)).andExpect(status().isCreated());
        long arquivosAntes = arquivos();

        enviar(c.dono(), c.vistoriaId(), c.ambienteId(), c.origem(), 0L, solicitacao, detalhe(340))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("urn:vistoria:problem:complemento-conflict"));

        assertThat(arquivos()).isEqualTo(arquivosAntes);
        assertThat(complementos.findByVistoriaIdOrderByDataCriacaoAscIdAsc(c.vistoriaId())).hasSize(1);
    }

    @Test
    void segundaSolicitacaoParaMesmaOrigemAtivaRetorna409() throws Exception {
        Cenario c = cenario();
        enviar(c, UUID.randomUUID(), detalhe(330)).andExpect(status().isCreated());
        long arquivosAntes = arquivos();

        enviar(c, UUID.randomUUID(), detalhe(350)).andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("urn:vistoria:problem:complemento-conflict"));

        assertThat(arquivos()).isEqualTo(arquivosAntes);
        assertThat(complementos.findByVistoriaIdOrderByDataCriacaoAscIdAsc(c.vistoriaId())).hasSize(1);
    }

    @Test
    void duasSolicitacoesConcorrentesParaMesmaOrigemCriamApenasUmComplemento() throws Exception {
        Cenario c = cenario();
        long version = inspections.findById(c.vistoriaId()).orElseThrow().getVersion();
        var barreira = new CyclicBarrier(2);
        Callable<Integer> tentativa = () -> {
            barreira.await(5, TimeUnit.SECONDS);
            return enviar(c.dono(), c.vistoriaId(), c.ambienteId(), c.origem(), version, UUID.randomUUID(),
                    detalhe(330)).andReturn().getResponse().getStatus();
        };
        int[] status;
        try (var executor = Executors.newFixedThreadPool(2)) {
            var a = executor.submit(tentativa);
            var b = executor.submit(tentativa);
            status = new int[] {a.get(20, TimeUnit.SECONDS), b.get(20, TimeUnit.SECONDS)};
        }
        Arrays.sort(status);

        assertThat(status).containsExactly(201, 409);
        assertThat(complementos.findByVistoriaIdOrderByDataCriacaoAscIdAsc(c.vistoriaId())).hasSize(1);
        assertThat(inspections.findById(c.vistoriaId()).orElseThrow().getImagens()).hasSize(2);
    }

    @Test
    void leituraListaEConsultaSemDispararAnaliseNemMudarEstado() throws Exception {
        Cenario c = cenario();
        JsonNode criado = json(enviar(c, UUID.randomUUID(), detalhe(330)).andExpect(status().isCreated()));
        String id = criado.get("id").asText();
        await(() -> ia.calls(c.vistoriaId()) >= 2); // análise comum da foto de detalhe, ainda sem worker específico
        var antes = inspections.findById(c.vistoriaId()).orElseThrow();

        mvc.perform(get("/api/vistorias/" + c.vistoriaId() + "/complementos").header("Authorization", bearer(c.dono())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(id));
        mvc.perform(get("/api/vistorias/" + c.vistoriaId() + "/complementos/" + id).header("Authorization", bearer(c.dono())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id))
                .andExpect(jsonPath("$.origem.indiceAchado").value(0));
        mvc.perform(get("/api/vistorias/" + c.vistoriaId() + "/complementos/" + UUID.randomUUID())
                .header("Authorization", bearer(c.dono()))).andExpect(status().isNotFound());
        mvc.perform(get("/api/vistorias/" + c.vistoriaId() + "/complementos/" + id)
                .header("Authorization", bearer(user()))).andExpect(status().isForbidden());

        var depois = inspections.findById(c.vistoriaId()).orElseThrow();
        assertThat(depois.getVersion()).isEqualTo(antes.getVersion());
        assertThat(depois.getStatus()).isEqualTo(antes.getStatus());
        assertThat(ia.calls(c.vistoriaId())).isEqualTo(2);
    }

    @Test
    void historicoContinuaLegivelEmRelatorioFormalizado() throws Exception {
        Cenario c = cenario();
        enviar(c, UUID.randomUUID(), detalhe(330)).andExpect(status().isCreated());
        mutate(c.vistoriaId(), s -> s.setStatus(VistoriaStatus.RELATORIO_DISPONIVEL));

        mvc.perform(get("/api/vistorias/" + c.vistoriaId() + "/complementos").header("Authorization", bearer(c.dono())))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1));
    }
}
