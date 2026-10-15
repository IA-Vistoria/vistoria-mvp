package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.vistoria.application.analysis.ComplementoAnaliseService;
import br.com.vistoriapredial.vistoria.domain.ComplementoFotografico;
import br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem;
import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;

import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** C05: worker único com claim e token, espelho de status, retry limitado, dispensa e descarte de resposta obsoleta. */
class ComplementoAnaliseIntegrationTest extends ComplementoIntegrationSupport {

    @Autowired ComplementoAnaliseService worker;
    @Autowired br.com.vistoriapredial.vistoria.persistence.ImagemVistoriaRepository imagens;

    ComplementoFotografico complemento(JsonNode criado) {
        return complementoRepository.findById(criado.get("id").asText()).orElseThrow();
    }

    void aguardarStatus(JsonNode criado, StatusAnaliseImagem esperado) {
        await(() -> complemento(criado).getStatus() == esperado);
    }

    StatusAnaliseImagem statusDaFoto(JsonNode criado) {
        return imagens.findById(criado.get("imagemDetalheId").longValue()).orElseThrow().getStatusAnalise();
    }

    @Test
    void envioConcluiComparacaoUmaVezEEspelhaOStatusNaFotoDeDetalhe() throws Exception {
        Cenario c = cenario();
        JsonNode criado = criarComplemento(c, detalhe(320));
        UUID id = UUID.fromString(criado.get("id").asText());

        aguardarStatus(criado, StatusAnaliseImagem.CONCLUIDA);

        var salvo = complemento(criado);
        assertThat(salvo.getDataConclusao()).isNotNull();
        assertThat(salvo.getResultadoJson()).contains("REFORCA_INDICIO").contains("MESMA_REGIAO");
        assertThat(statusDaFoto(criado)).isEqualTo(StatusAnaliseImagem.CONCLUIDA);
        assertThat(imagens.findById(criado.get("imagemDetalheId").longValue()).orElseThrow().getAnaliseJson()).isNotBlank();
        assertThat(ia.comparacoes(id)).isEqualTo(1);
        // a foto de detalhe não passa pela análise individual comum
        assertThat(ia.calls(c.vistoriaId())).isEqualTo(1);
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .get("/api/vistorias/" + c.vistoriaId() + "/complementos/" + id)
                        .header("Authorization", bearer(c.dono())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.statusAnalise").value("CONCLUIDA"))
                .andExpect(jsonPath("$.resultadoComparacao").value("REFORCA_INDICIO"))
                .andExpect(jsonPath("$.correspondencia").value("MESMA_REGIAO"))
                .andExpect(jsonPath("$.indicesAchadosRelacionados[0]").value(0))
                .andExpect(jsonPath("$.versaoPrompt").value("cmp-v1"));
    }

    @Test
    void eventosDuplicadosNaoChamamOProviderDuasVezes() throws Exception {
        Cenario c = cenario();
        JsonNode criado = criarComplemento(c, detalhe(320));
        UUID id = UUID.fromString(criado.get("id").asText());
        aguardarStatus(criado, StatusAnaliseImagem.CONCLUIDA);

        worker.processar(id);
        worker.processar(id);
        worker.processarSeVinculada(criado.get("imagemDetalheId").longValue());

        assertThat(ia.comparacoes(id)).isEqualTo(1);
    }

    @Test
    void falhaDoProviderPreservaAOrigemELiberaRetryExplicitoSemReprocessarPorEvento() throws Exception {
        Cenario c = cenario();
        ia.comparador = s -> { throw new IllegalStateException("provider indisponível"); };
        JsonNode criado = criarComplemento(c, detalhe(320));
        UUID id = UUID.fromString(criado.get("id").asText());

        aguardarStatus(criado, StatusAnaliseImagem.FALHOU);

        assertThat(statusDaFoto(criado)).isEqualTo(StatusAnaliseImagem.FALHOU);
        var origem = imagens.findById(c.origem().imagemId()).orElseThrow();
        assertThat(origem.getStatusAnalise()).isEqualTo(StatusAnaliseImagem.CONCLUIDA);
        assertThat(origem.getAnaliseJson()).isNotBlank();
        // evento repetido não inicia nova chamada sem ação da pessoa
        worker.processar(id);
        worker.processarSeVinculada(criado.get("imagemDetalheId").longValue());
        assertThat(ia.comparacoes(id)).isEqualTo(1);

        ia.restaurarComparador();
        mvc.perform(post("/api/vistorias/" + c.vistoriaId() + "/complementos/" + id + "/reanalise")
                        .header("Authorization", bearer(c.dono())))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.statusAnalise").value("PENDENTE"));
        aguardarStatus(criado, StatusAnaliseImagem.CONCLUIDA);
        assertThat(ia.comparacoes(id)).isEqualTo(1);
        assertThat(complemento(criado).getTentativas()).isEqualTo(1);
    }

    @Test
    void retryAplicaLimiteDeTresReanalisesEAQuartaERejeitada() throws Exception {
        Cenario c = cenario();
        ia.comparador = s -> { throw new IllegalStateException("provider indisponível"); };
        JsonNode criado = criarComplemento(c, detalhe(320));
        UUID id = UUID.fromString(criado.get("id").asText());
        aguardarStatus(criado, StatusAnaliseImagem.FALHOU);

        for (int tentativa = 1; tentativa <= 3; tentativa++) {
            int esperado = tentativa;
            mvc.perform(post("/api/vistorias/" + c.vistoriaId() + "/complementos/" + id + "/reanalise")
                            .header("Authorization", bearer(c.dono())))
                    .andExpect(status().isAccepted());
            await(() -> complemento(criado).getStatus() == StatusAnaliseImagem.FALHOU
                    && complemento(criado).getTentativas() == esperado && ia.comparacoes(id) == esperado + 1);
        }
        mvc.perform(post("/api/vistorias/" + c.vistoriaId() + "/complementos/" + id + "/reanalise")
                        .header("Authorization", bearer(c.dono())))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("urn:vistoria:problem:analysis-retry-limit"));
        assertThat(complemento(criado).getStatus()).isEqualTo(StatusAnaliseImagem.FALHOU);
    }

    @Test
    void retryExigeFalhaDonoEEstadoDeRascunho() throws Exception {
        Cenario c = cenario();
        JsonNode criado = criarComplemento(c, detalhe(320));
        UUID id = UUID.fromString(criado.get("id").asText());
        aguardarStatus(criado, StatusAnaliseImagem.CONCLUIDA);
        String caminho = "/api/vistorias/" + c.vistoriaId() + "/complementos/" + id + "/reanalise";

        mvc.perform(post(caminho).header("Authorization", bearer(c.dono()))).andExpect(status().isConflict());
        mvc.perform(post(caminho).header("Authorization", bearer(user()))).andExpect(status().isForbidden());
        mutate(c.vistoriaId(), s -> s.setStatus(VistoriaStatus.RELATORIO_DISPONIVEL));
        mvc.perform(post(caminho).header("Authorization", bearer(c.dono()))).andExpect(status().isConflict());

        assertThat(ia.comparacoes(id)).isEqualTo(1);
    }

    @Test
    void dispensaLiberaOFechamentoMantendoAFotoELimitacao() throws Exception {
        Cenario c = cenario();
        ia.comparador = s -> { throw new IllegalStateException("provider indisponível"); };
        JsonNode criado = criarComplemento(c, detalhe(320));
        UUID id = UUID.fromString(criado.get("id").asText());
        aguardarStatus(criado, StatusAnaliseImagem.FALHOU);
        long version = inspections.findById(c.vistoriaId()).orElseThrow().getVersion();

        // enquanto a falha não for tratada, o envio da vistoria é bloqueado
        submit(c.dono(), c.vistoriaId(), true).andExpect(status().isConflict());

        mvc.perform(put("/api/vistorias/" + c.vistoriaId() + "/complementos/" + id + "/dispensa")
                        .header("Authorization", bearer(c.dono())).contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("version", version))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.statusAnalise").value("FALHOU"))
                .andExpect(jsonPath("$.dispensadoEm").isNotEmpty());

        var foto = imagens.findById(criado.get("imagemDetalheId").longValue()).orElseThrow();
        assertThat(foto.getStatusAnalise()).isEqualTo(StatusAnaliseImagem.CONCLUIDA);
        assertThat(foto.getAnaliseJson()).contains("INSUFICIENTE").doesNotContain("FISSURA_APARENTE");
        assertThat(inspections.findById(c.vistoriaId()).orElseThrow().getImagens()).hasSize(2);
        // idempotente e sem nova chamada ao provider
        mvc.perform(put("/api/vistorias/" + c.vistoriaId() + "/complementos/" + id + "/dispensa")
                        .header("Authorization", bearer(c.dono())).contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("version", version))))
                .andExpect(status().isOk());
        assertThat(ia.comparacoes(id)).isEqualTo(1);
        // sem a falha pendente, o envio segue
        submit(c.dono(), c.vistoriaId(), true).andExpect(status().isAccepted());
    }

    @Test
    void processandoNaoPodeSerDispensadoNemReenviadoEConcluidoTambemNao() throws Exception {
        Cenario c = cenario();
        var envio = enviarComPortao(c);
        UUID id = UUID.fromString(envio.get("id").asText());
        assertThat(ia.aguardarInicioComparacao(id)).isTrue();
        assertThat(complemento(envio).getStatus()).isEqualTo(StatusAnaliseImagem.PROCESSANDO);
        long version = inspections.findById(c.vistoriaId()).orElseThrow().getVersion();
        String dispensa = "/api/vistorias/" + c.vistoriaId() + "/complementos/" + id + "/dispensa";

        mvc.perform(put(dispensa).header("Authorization", bearer(c.dono())).contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("version", version))))
                .andExpect(status().isConflict());
        mvc.perform(post("/api/vistorias/" + c.vistoriaId() + "/complementos/" + id + "/reanalise")
                        .header("Authorization", bearer(c.dono())))
                .andExpect(status().isConflict());

        ia.liberarComparacao(id);
        aguardarStatus(envio, StatusAnaliseImagem.CONCLUIDA);
        mvc.perform(put(dispensa).header("Authorization", bearer(c.dono())).contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("version", version))))
                .andExpect(status().isConflict());
    }

    @Test
    void respostaObsoletaDeTentativaAntigaEDescartadaPeloToken() throws Exception {
        Cenario c = cenario();
        var envio = enviarComPortao(c);
        UUID id = UUID.fromString(envio.get("id").asText());
        assertThat(ia.aguardarInicioComparacao(id)).isTrue();

        // simula reinício do processo: a tentativa 1 continua em voo, a recuperação inicia a tentativa 2
        ia.comparador = s -> {
            var padrao = ia.comparacaoPadrao(s);
            return new br.com.vistoriapredial.vistoria.application.ia.ResultadoComparacaoIa(padrao.complementoId(), padrao.origem(),
                    padrao.observacaoDetalhe(), padrao.correspondencia(),
                    br.com.vistoriapredial.vistoria.application.ia.ResultadoComparacao.INCONCLUSIVO,
                    java.util.List.of(), java.util.List.of("tentativa atual"), "fixture-fase4", "cmp-v2");
        };
        var antigo = ia.comparacaoGates.remove(id);
        worker.recuperarEProcessar(envio.get("imagemDetalheId").longValue());
        aguardarStatus(envio, StatusAnaliseImagem.CONCLUIDA);
        String resultadoAtual = complemento(envio).getResultadoJson();
        assertThat(resultadoAtual).contains("INCONCLUSIVO").contains("cmp-v2");

        // a resposta antiga (REFORCA_INDICIO) chega por último e não sobrescreve nada
        antigo.countDown(); // libera o thread antigo preso no portão original
        Thread.sleep(300);
        assertThat(complemento(envio).getResultadoJson()).isEqualTo(resultadoAtual);
        assertThat(complemento(envio).getStatus()).isEqualTo(StatusAnaliseImagem.CONCLUIDA);
    }

    @Test
    void exclusaoDaVistoriaComRespostaEmVooNaoRecriaRegistro() throws Exception {
        Cenario c = cenario();
        var envio = enviarComPortao(c);
        UUID id = UUID.fromString(envio.get("id").asText());
        assertThat(ia.aguardarInicioComparacao(id)).isTrue();

        mvc.perform(delete("/api/vistorias/" + c.vistoriaId()).header("Authorization", bearer(c.dono())))
                .andExpect(status().isNoContent());
        ia.liberarComparacao(id);
        Thread.sleep(500);

        assertThat(complementoRepository.findById(id.toString())).isEmpty();
        assertThat(inspections.findById(c.vistoriaId())).isEmpty();
    }

    @Test
    void recuperacaoAposRestartReprocessaApenasEmProcessamentoInterrompido() throws Exception {
        Cenario c = cenario();
        var envio = enviarComPortao(c);
        UUID id = UUID.fromString(envio.get("id").asText());
        assertThat(ia.aguardarInicioComparacao(id)).isTrue();
        var antigo = ia.comparacaoGates.remove(id); // a próxima tentativa não fica presa
        int antes = ia.comparacoes(id);

        worker.recuperarEProcessar(envio.get("imagemDetalheId").longValue());
        aguardarStatus(envio, StatusAnaliseImagem.CONCLUIDA);

        assertThat(ia.comparacoes(id)).isEqualTo(antes + 1);
        antigo.countDown();
    }

    /** Envia um complemento com o provider preso, para observar PROCESSANDO. */
    JsonNode enviarComPortao(Cenario c) throws Exception {
        UUID solicitacao = UUID.randomUUID();
        // o id do complemento só existe depois do envio; o portão é armado pela primeira chamada
        ia.armarPortaoProximaComparacao();
        return json(enviar(c, solicitacao, detalhe(320)).andExpect(status().isCreated()));
    }
}
