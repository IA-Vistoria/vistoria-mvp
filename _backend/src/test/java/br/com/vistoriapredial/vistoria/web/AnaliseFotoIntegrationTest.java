package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.vistoria.domain.*;
import br.com.vistoriapredial.vistoria.application.ia.EvidenciaAnaliseIa;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoria;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory.*;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;

import java.time.LocalDateTime;
import java.util.List;
import java.util.concurrent.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "spring.datasource.url=jdbc:h2:mem:analise-foto;MODE=Oracle;DB_CLOSE_DELAY=-1")
@AutoConfigureMockMvc
class AnaliseFotoIntegrationTest extends FotosIntegrationSupport {
    @Test
    void loteDoAmbienteEntregaEstadosOrdenadosSemDispararIaEProtegePosse() throws Exception {
        var owner = user();
        var v = create(owner);
        long id = v.get("id").longValue();
        long ambienteId = v.get("ambientes").get(0).get("id").longValue();
        mutate(id, stored -> {
            var ambiente = stored.getAmbientes().get(0);
            stored.getImagens().add(new ImagemVistoria(stored, ambiente, CategoriaEvidencia.VISAO_GERAL,
                    "primeira.jpg", LocalDateTime.now()));
            var segunda = new ImagemVistoria(stored, ambiente, CategoriaEvidencia.DETALHE,
                    "segunda.jpg", LocalDateTime.now());
            segunda.falharAnaliseIndividual();
            stored.getImagens().add(segunda);
        });
        String path = "/api/vistorias/" + id + "/ambientes/" + ambienteId + "/analises";
        var response = httpGet(owner, path);
        assertThat(response.statusCode()).isEqualTo(200);
        var lote = mapper.readTree(response.body());
        assertThat(lote.size()).isEqualTo(2);
        assertThat(lote.get(0).get("imagemId").longValue()).isLessThan(lote.get(1).get("imagemId").longValue());
        assertThat(lote.get(0).get("analise").get("statusAnalise").asText()).isEqualTo("PENDENTE");
        assertThat(lote.get(1).get("analise").get("statusAnalise").asText()).isEqualTo("FALHOU");
        assertThat(httpGet(user(), path).statusCode()).isEqualTo(403);
        assertThat(httpGet(owner, "/api/vistorias/" + id + "/ambientes/" + Long.MAX_VALUE + "/analises").statusCode())
                .isEqualTo(404);
        verify(ia, never()).analisarImagem(any(), any());
    }

    record Photo(Usuario owner, long inspection, long image) {
        String path() { return "/api/vistorias/" + inspection + "/imagens/" + image + "/analise"; }
    }
    Photo uploadPhoto(Usuario owner) throws Exception {
        var v = create(owner); long id = v.get("id").longValue();
        var response = upload(owner, id, v.get("ambientes").get(0).get("id").longValue(), "VISAO_GERAL", "fixture.jpg", "image/jpeg", picture("image/jpeg"));
        assertThat(response.statusCode()).isEqualTo(200);
        return new Photo(owner, id, mapper.readTree(response.body()).get("imagens").get(0).get("id").longValue());
    }
    String finding(EvidenciaAnaliseIa evidence) throws Exception {
        return mapper.writeValueAsString(new ObservacaoImagem(evidence.storagePath(), AnaliseVistoria.QualidadeEvidencia.SUFICIENTE,
                "Fissura da foto " + evidence.imagemId(), List.of("Apenas visual"), "Aproxime a câmera",
                List.of(new ObservacaoAchado("PAREDE", "Sala", "FISSURA", "Fissura na parede", "Linha visível", "Requer avaliação",
                        AnaliseVistoria.GravidadeAchado.MEDIA, AnaliseVistoria.ConfiancaAchado.ALTA, "Consultar profissional",
                        "Parede esquerda", "Fotografe mais perto", new AnaliseVistoria.AreaMarcada(0.1, 0.2, 0.3, 0.4)))));
    }
    @ParameterizedTest @ValueSource(strings = {"PENDENTE", "PROCESSANDO", "FALHOU"})
    void consultaRefleteEstadoPersistidoSemInventarResultadoOuDispararIa(String state) throws Exception {
        var owner = user(); var v = create(owner); long id = v.get("id").longValue();
        mutate(id, stored -> {
            var image = new ImagemVistoria(stored, stored.getAmbientes().get(0), CategoriaEvidencia.VISAO_GERAL, "fixture.jpg", LocalDateTime.now());
            if (state.equals("PROCESSANDO")) image.marcarProcessando();
            if (state.equals("FALHOU")) image.falharAnaliseIndividual();
            stored.getImagens().add(image);
        });
        long imageId = inspections.findById(id).orElseThrow().getImagens().get(0).getId();
        var photo = new Photo(owner, id, imageId); var response = httpGet(owner, photo.path());
        assertThat(response.statusCode()).isEqualTo(200);
        var json = mapper.readTree(response.body());
        assertThat(json.get("statusAnalise").asText()).isEqualTo(state);
        assertThat(json.get("resumoGeral").isNull()).isTrue();
        assertThat(json.get("achados").size()).isZero();
        assertThat(images.findById(imageId).orElseThrow().getStatusAnalise().name()).isEqualTo(state);
        assertThat(images.findById(imageId).orElseThrow().getAnaliseJson()).isNull();
        verify(ia, never()).analisarImagem(any(), any());
    }
    @Test
    void listenerRealPersisteProcessandoDepoisResultadoLigadoAFoto() throws Exception {
        var started = new CountDownLatch(1); var release = new CountDownLatch(1);
        doAnswer(invocation -> {
            started.countDown();
            if (!release.await(10, TimeUnit.SECONDS)) throw new IllegalStateException("deadline");
            return finding(invocation.getArgument(1));
        }).when(ia).analisarImagem(any(), any());
        Photo photo;
        try {
            photo = uploadPhoto(user());
            assertThat(started.await(10, TimeUnit.SECONDS)).isTrue();
            var processing = mapper.readTree(httpGet(photo.owner(), photo.path()).body());
            assertThat(processing.get("statusAnalise").asText()).isEqualTo("PROCESSANDO");
            assertThat(processing.get("achados").size()).isZero();
            assertThat(images.findById(photo.image()).orElseThrow().getStatusAnalise()).isEqualTo(StatusAnaliseImagem.PROCESSANDO);
        } finally { release.countDown(); }
        finishAsyncBeforeCleanup();
        var response = httpGet(photo.owner(), photo.path());
        assertThat(response.statusCode()).isEqualTo(200);
        var json = mapper.readTree(response.body());
        assertThat(json.get("statusAnalise").asText()).isEqualTo("CONCLUIDA");
        assertThat(json.get("resumoGeral").asText()).isEqualTo("Fissura da foto " + photo.image());
        assertThat(json.get("achados").size()).isEqualTo(1);
        var finding = json.get("achados").get(0);
        assertThat(finding.get("indice").intValue()).isZero();
        assertThat(finding.get("tipo").asText()).isEqualTo("FISSURA");
        assertThat(finding.get("descricao").asText()).isEqualTo("Fissura na parede");
        assertThat(finding.get("gravidade").asText()).isEqualTo("MEDIA");
        assertThat(finding.get("confianca").asText()).isEqualTo("ALTA");
        assertThat(finding.get("localizacao").asText()).isEqualTo("Parede esquerda");
        assertThat(finding.get("mensagemGuiada").asText()).isEqualTo("Fotografe mais perto");
        assertThat(finding.get("areaMarcada").get("x").doubleValue()).isEqualTo(0.1);
        assertThat(finding.get("areaMarcada").get("y").doubleValue()).isEqualTo(0.2);
        assertThat(finding.get("areaMarcada").get("largura").doubleValue()).isEqualTo(0.3);
        assertThat(finding.get("areaMarcada").get("altura").doubleValue()).isEqualTo(0.4);
        var stored = images.findById(photo.image()).orElseThrow();
        assertThat(stored.getStatusAnalise()).isEqualTo(StatusAnaliseImagem.CONCLUIDA);
        assertThat(mapper.readTree(stored.getAnaliseJson()).get("storagePath").asText()).isEqualTo(stored.getUrl());
        assertThat(mapper.readTree(stored.getAnaliseJson()).path("versaoPrompt").asText()).isEqualTo("mock-prompt-v4");
        assertThat(mapper.readTree(stored.getAnaliseJson()).path("modelo").asText()).isEqualTo("mock-model-test");
        assertThat(inspections.findById(photo.inspection()).orElseThrow().getStatus()).isEqualTo(VistoriaStatus.EM_RASCUNHO);
        assertThat(json.toString()).doesNotContain(stored.getUrl(), "hash-fixture", "storagePath");
    }
    @ParameterizedTest @ValueSource(strings = {"json", "schema", "association", "textoLongo", "timeout"})
    void saidaInvalidaOuFalhaNaoEhPersistidaComoSucesso(String scenario) throws Exception {
        doAnswer(invocation -> {
            EvidenciaAnaliseIa evidence = invocation.getArgument(1);
            if (scenario.equals("timeout")) throw new IllegalStateException("timeout do provedor de teste");
            if (scenario.equals("json")) return "{invalido";
            ObjectNode result = (ObjectNode) mapper.readTree(finding(evidence));
            if (scenario.equals("schema")) result.remove("qualidade");
            if (scenario.equals("association")) result.put("storagePath", "foto-de-outro-cliente.jpg");
            if (scenario.equals("textoLongo")) result.put("resumo", "x".repeat(2001));
            return mapper.writeValueAsString(result);
        }).when(ia).analisarImagem(any(), any());
        var photo = uploadPhoto(user()); finishAsyncBeforeCleanup();
        var stored = images.findById(photo.image()).orElseThrow();
        assertThat(stored.getStatusAnalise()).isEqualTo(StatusAnaliseImagem.FALHOU);
        assertThat(stored.getAnaliseJson()).isNull();
        var response = httpGet(photo.owner(), photo.path());
        assertThat(response.statusCode()).isEqualTo(200);
        var json = mapper.readTree(response.body());
        assertThat(json.get("statusAnalise").asText()).isEqualTo("FALHOU");
        assertThat(json.get("resumoGeral").isNull()).isTrue();
        assertThat(json.get("achados").size()).isZero();
        assertThat(inspections.findById(photo.inspection()).orElseThrow().getStatus()).isEqualTo(VistoriaStatus.EM_RASCUNHO);
    }
    @ParameterizedTest @ValueSource(strings = {"json", "association"})
    void resultadoPersistidoCorrompidoNaoEhExpostoComoSucesso(String scenario) throws Exception {
        var photo = uploadPhoto(user()); finishAsyncBeforeCleanup();
        var stored = images.findById(photo.image()).orElseThrow();
        ObjectNode document = (ObjectNode) mapper.readTree(stored.getAnaliseJson());
        document.put("storagePath", "arquivo-privado-de-outra-foto.jpg");
        document.put("resumo", "resultado privado que não pode vazar");
        String corrupted = scenario.equals("json") ? "{conteudo-privado-invalido" : mapper.writeValueAsString(document);
        mutate(photo.inspection(), v -> v.getImagens().get(0).registrarAnaliseIndividual(corrupted));
        var response = httpGet(photo.owner(), photo.path());
        assertThat(response.statusCode()).isEqualTo(500);
        assertThat(mapper.readTree(response.body()).get("achados")).isNull();
        assertThat(new String(response.body(), java.nio.charset.StandardCharsets.UTF_8))
                .doesNotContain("resultado privado", "arquivo-privado", "conteudo-privado", uploads.toString());
    }
    @Test
    void outraFotoNaoRecebeAchadosDaPrimeira() throws Exception {
        doAnswer(invocation -> finding(invocation.getArgument(1))).when(ia).analisarImagem(any(), any());
        var first = uploadPhoto(user()); var second = uploadPhoto(first.owner()); finishAsyncBeforeCleanup();
        var result = mapper.readTree(httpGet(second.owner(), second.path()).body());
        assertThat(result.get("resumoGeral").asText()).isEqualTo("Fissura da foto " + second.image());
        assertThat(result.get("resumoGeral").asText()).isNotEqualTo("Fissura da foto " + first.image());
    }
    @Test
    void consultaDevolveARespostaConversacionalDaFoto() throws Exception {
        doAnswer(invocation -> mapper.writeValueAsString(new ObservacaoImagem(
                ((EvidenciaAnaliseIa) invocation.getArgument(1)).storagePath(), AnaliseVistoria.QualidadeEvidencia.SUFICIENTE,
                "Ambiente visível", List.of(), null, List.of(), "A parede aparece inteira e sem manchas.")))
                .when(ia).analisarImagem(any(), any());
        var photo = uploadPhoto(user()); finishAsyncBeforeCleanup();

        var json = mapper.readTree(httpGet(photo.owner(), photo.path()).body());

        assertThat(json.get("respostaConversa").asText()).isEqualTo("A parede aparece inteira e sem manchas.");
    }

    @Test
    void acessoDeOutroDonoRetorna403SemAchados() throws Exception {
        var photo = uploadPhoto(user()); finishAsyncBeforeCleanup();
        var response = httpGet(user(), photo.path());
        assertThat(response.statusCode()).isEqualTo(403);
        assertThat(mapper.readTree(response.body()).get("achados")).isNull();
        assertThat(new String(response.body(), java.nio.charset.StandardCharsets.UTF_8)).doesNotContain("Ambiente visível", "resumoGeral");
    }
    @ParameterizedTest @ValueSource(strings = {"mismatch", "imagemAusente", "vistoriaAusente", "idInvalido", "semJwt"})
    void referenciaOuAutenticacaoInvalidaNaoRetornaAnalise(String scenario) throws Exception {
        var photo = uploadPhoto(user()); finishAsyncBeforeCleanup();
        long inspection = photo.inspection(); long image = photo.image(); String path = photo.path(); int status = 404;
        if (scenario.equals("mismatch")) inspection = create(photo.owner()).get("id").longValue();
        if (scenario.equals("imagemAusente")) image = Long.MAX_VALUE;
        if (scenario.equals("vistoriaAusente")) inspection = Long.MAX_VALUE;
        path = "/api/vistorias/" + inspection + "/imagens/" + image + "/analise";
        if (scenario.equals("idInvalido")) { path = "/api/vistorias/abc/imagens/1/analise"; status = 400; }
        if (scenario.equals("semJwt")) status = 401;
        var response = httpGet(scenario.equals("semJwt") ? null : photo.owner(), path);
        assertThat(response.statusCode()).isEqualTo(status);
        assertThat(mapper.readTree(response.body()).get("status").intValue()).isEqualTo(status);
        assertThat(mapper.readTree(response.body()).get("achados")).isNull();
    }

    @Test
    void reanalisePermiteAteTresTentativasERetorna409NaQuarta() throws Exception {
        var owner = user();
        var photo = uploadPhoto(owner);
        finishAsyncBeforeCleanup();
        long imageId = photo.image();
        long inspectionId = photo.inspection();
        String reanalisarPath = "/api/vistorias/" + inspectionId + "/imagens/" + imageId + "/reanalise";

        // Simula falha na análise inicial
        mutate(inspectionId, v -> v.getImagens().get(0).falharAnaliseIndividual());

        // 1ª reanálise -> 202
        var res1 = httpPost(owner, reanalisarPath);
        assertThat(res1.statusCode()).isEqualTo(202);
        finishAsyncBeforeCleanup();
        mutate(inspectionId, v -> v.getImagens().get(0).falharAnaliseIndividual());

        // 2ª reanálise -> 202
        var res2 = httpPost(owner, reanalisarPath);
        assertThat(res2.statusCode()).isEqualTo(202);
        finishAsyncBeforeCleanup();
        mutate(inspectionId, v -> v.getImagens().get(0).falharAnaliseIndividual());

        // 3ª reanálise -> 202
        var res3 = httpPost(owner, reanalisarPath);
        assertThat(res3.statusCode()).isEqualTo(202);
        finishAsyncBeforeCleanup();
        mutate(inspectionId, v -> v.getImagens().get(0).falharAnaliseIndividual());

        // 4ª reanálise -> 409
        var res4 = httpPost(owner, reanalisarPath);
        assertThat(res4.statusCode()).isEqualTo(409);
        var json = mapper.readTree(res4.body());
        assertThat(json.get("type").asText()).isEqualTo("urn:vistoria:problem:analysis-retry-limit");
        assertThat(json.get("detail").asText()).isEqualTo("Esta foto já foi analisada de novo 3 vezes. Remova e tire outra.");
    }
}
