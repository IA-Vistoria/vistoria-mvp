package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import org.junit.jupiter.api.Test;

import java.security.MessageDigest;
import java.util.HexFormat;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class RelatorioPdfFormalizadoIntegrationTest extends RelatorioIntegrationSupport {

    @Test
    void outroClienteNaoFormalizaNemGeraPdf() throws Exception {
        var owner = user();
        var outro = user();
        long id = analyzed(owner).get("id").longValue();
        reviewAll(owner, id);

        command(outro, id, "relatorio").andExpect(status().isForbidden());

        var vistoriaDb = inspections.findById(id).orElseThrow();
        assertThat(vistoriaDb.getStatus()).isEqualTo(VistoriaStatus.REVISAO_PENDENTE);
        assertThat(vistoriaDb.getRelatorioPdfPath()).isNull();
    }

    @Test
    void rascunhoNaoFormalizaERespondeConflito() throws Exception {
        var owner = user();
        long id = create(owner).get("id").longValue();

        command(owner, id, "relatorio").andExpect(status().isConflict());

        var vistoriaDb = inspections.findById(id).orElseThrow();
        assertThat(vistoriaDb.getStatus()).isEqualTo(VistoriaStatus.EM_RASCUNHO);
        assertThat(vistoriaDb.getRelatorioPdfPath()).isNull();
    }

    @Test
    void revisaoPendenteNaoFormalizaERespondeConflito() throws Exception {
        var owner = user();
        long id = analyzed(owner).get("id").longValue();
        // dataConclusao marca o fim da análise; só a formalização a sobrescreve.
        var concluidaEm = inspections.findById(id).orElseThrow().getDataConclusao();

        command(owner, id, "relatorio").andExpect(status().isConflict());

        var vistoriaDb = inspections.findById(id).orElseThrow();
        assertThat(vistoriaDb.getStatus()).isEqualTo(VistoriaStatus.REVISAO_PENDENTE);
        assertThat(vistoriaDb.getRelatorioPdfPath()).isNull();
        assertThat(vistoriaDb.getDataConclusao()).isEqualTo(concluidaEm);
    }

    @Test
    void doisDownloadsSeguidosDevolvemBytesIdenticosComHashSha256() throws Exception {
        var owner = user();
        var v = analyzed(owner);
        long id = v.get("id").longValue();
        reviewAll(owner, id);

        // Formaliza o relatório
        command(owner, id, "relatorio").andExpect(status().isOk());

        var vistoriaDb = inspections.findById(id).orElseThrow();
        assertThat(vistoriaDb.getStatus()).isEqualTo(VistoriaStatus.RELATORIO_DISPONIVEL);
        assertThat(vistoriaDb.getRelatorioPdfPath()).isNotNull().contains("/relatorios/vistoria-").endsWith(".pdf");
        assertThat(vistoriaDb.getRelatorioPdfSha256()).isNotNull().hasSize(64);

        // 1º download
        var res1 = mvc.perform(get("/api/vistorias/" + id + "/relatorio/pdf")
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andExpect(content().contentType("application/pdf"))
                .andExpect(header().exists("X-Relatorio-Sha256"))
                .andReturn();

        byte[] bytes1 = res1.getResponse().getContentAsByteArray();
        String sha1 = res1.getResponse().getHeader("X-Relatorio-Sha256");

        String hashCalculado = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes1));
        assertThat(sha1).isEqualTo(hashCalculado);
        assertThat(vistoriaDb.getRelatorioPdfSha256()).isEqualTo(hashCalculado);

        // 2º download
        var res2 = mvc.perform(get("/api/vistorias/" + id + "/relatorio/pdf")
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Relatorio-Sha256", sha1))
                .andReturn();

        byte[] bytes2 = res2.getResponse().getContentAsByteArray();
        assertThat(bytes2).isEqualTo(bytes1);
    }

    @Test
    void mudancaNoPreLaudoAposFormalizarNaoAlteraPdfBaixado() throws Exception {
        var owner = user();
        var v = analyzed(owner);
        long id = v.get("id").longValue();
        reviewAll(owner, id);

        command(owner, id, "relatorio").andExpect(status().isOk());

        // Baixa o PDF original
        byte[] original = mvc.perform(get("/api/vistorias/" + id + "/relatorio/pdf")
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray();

        // Simula deriva no banco: altera o preLaudoIa diretamente após formalização
        mutate(id, vistoria -> vistoria.setPreLaudoIa("{\"versaoAlterada\": true}"));

        // O download continua devolvendo exatamente o PDF estático gravado no storage
        byte[] aposDeriva = mvc.perform(get("/api/vistorias/" + id + "/relatorio/pdf")
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray();

        assertThat(aposDeriva).isEqualTo(original);
    }

    @Test
    void concluirRelatorioRepetidoNaoCriaSegundoArquivo() throws Exception {
        var owner = user();
        var v = analyzed(owner);
        long id = v.get("id").longValue();
        reviewAll(owner, id);

        command(owner, id, "relatorio").andExpect(status().isOk());
        var first = inspections.findById(id).orElseThrow();
        String path1 = first.getRelatorioPdfPath();
        String sha1 = first.getRelatorioPdfSha256();

        // Chama novamente a formalização (idempotente)
        command(owner, id, "relatorio").andExpect(status().isOk());
        var second = inspections.findById(id).orElseThrow();

        assertThat(second.getRelatorioPdfPath()).isEqualTo(path1);
        assertThat(second.getRelatorioPdfSha256()).isEqualTo(sha1);
    }

    @Test
    void vistoriaFormalizadaAntigaGeraNoPrimeiroDownloadEServeMesmoArquivoNoSegundo() throws Exception {
        var owner = user();
        var v = analyzed(owner);
        long id = v.get("id").longValue();
        reviewAll(owner, id);

        command(owner, id, "relatorio").andExpect(status().isOk());

        // Simula registro formalizado antigo limpando os campos
        mutate(id, vistoria -> {
            vistoria.setRelatorioPdfPath(null);
            vistoria.setRelatorioPdfSha256(null);
        });

        var antesDownload = inspections.findById(id).orElseThrow();
        assertThat(antesDownload.getRelatorioPdfPath()).isNull();

        // Primeiro download: gera, salva e grava no banco
        byte[] bytes1 = mvc.perform(get("/api/vistorias/" + id + "/relatorio/pdf")
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray();

        var aposDownload = inspections.findById(id).orElseThrow();
        assertThat(aposDownload.getRelatorioPdfPath()).isNotNull();
        assertThat(aposDownload.getRelatorioPdfSha256()).isNotNull();

        // Segundo download: serve o arquivo gravado
        byte[] bytes2 = mvc.perform(get("/api/vistorias/" + id + "/relatorio/pdf")
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray();

        assertThat(bytes2).isEqualTo(bytes1);
    }

    @Test
    void codigoVerificacaoExpostoNoDtoCom12PrimeirosCaracteresEmMaiusculo() throws Exception {
        var owner = user();
        var v = analyzed(owner);
        long id = v.get("id").longValue();
        reviewAll(owner, id);

        var formalizada = command(owner, id, "relatorio").andExpect(status().isOk());
        var vistoriaDb = inspections.findById(id).orElseThrow();
        String expectedCod = vistoriaDb.getRelatorioPdfSha256().substring(0, 12).toUpperCase();

        formalizada.andExpect(jsonPath("$.relatorioCodigoVerificacao").value(expectedCod));

        read(owner, id).andExpect(jsonPath("$.relatorioCodigoVerificacao").value(expectedCod));
    }

    @Test
    void downloadsSimultaneosDeVistoriaSemPdfPreGravadoConcluemSemErroDeTransacao() throws Exception {
        var owner = user();
        var v = analyzed(owner);
        long id = v.get("id").longValue();
        reviewAll(owner, id);

        command(owner, id, "relatorio").andExpect(status().isOk());

        // Simula registro formalizado antigo limpando os campos
        mutate(id, vistoria -> {
            vistoria.setRelatorioPdfPath(null);
            vistoria.setRelatorioPdfSha256(null);
        });

        int threads = 4;
        var executorService = java.util.concurrent.Executors.newFixedThreadPool(threads);
        var latch = new java.util.concurrent.CountDownLatch(1);
        var results = new java.util.concurrent.CopyOnWriteArrayList<org.springframework.test.web.servlet.MvcResult>();
        var errors = new java.util.concurrent.CopyOnWriteArrayList<Throwable>();

        java.util.List<java.util.concurrent.Future<?>> futures = new java.util.ArrayList<>();
        for (int i = 0; i < threads; i++) {
            futures.add(executorService.submit(() -> {
                try {
                    latch.await();
                    var res = mvc.perform(get("/api/vistorias/" + id + "/relatorio/pdf")
                                    .header("Authorization", bearer(owner)))
                            .andReturn();
                    results.add(res);
                } catch (Throwable t) {
                    errors.add(t);
                }
            }));
        }

        latch.countDown();
        for (var f : futures) {
            f.get(10, java.util.concurrent.TimeUnit.SECONDS);
        }
        executorService.shutdown();

        assertThat(errors).isEmpty();
        assertThat(results).hasSize(threads);
        for (var res : results) {
            assertThat(res.getResponse().getStatus()).isEqualTo(200);
            assertThat(res.getResponse().getContentAsByteArray()).isNotEmpty();
        }
    }
}
