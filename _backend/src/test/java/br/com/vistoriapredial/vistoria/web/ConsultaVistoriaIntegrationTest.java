package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.vistoria.domain.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;

import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:consulta-vistoria;MODE=Oracle;DB_CLOSE_DELAY=-1")
@AutoConfigureMockMvc
class ConsultaVistoriaIntegrationTest extends VistoriaIntegrationSupport {
    @Test
    void donoLeGrafoPersistidoSemCaminhoFisicoOuSegredo() throws Exception {
        var owner = user(); var v = create(owner); long id = v.get("id").longValue();
        mutate(id, stored -> stored.getImagens().add(new ImagemVistoria(stored, stored.getAmbientes().get(0),
                CategoriaEvidencia.DETALHE, "diretorio-privado/foto-fixture.jpg", LocalDateTime.now())));
        var after = json(read(owner, id).andExpect(status().isOk())
                .andExpect(jsonPath("$.clienteId").value(owner.getId()))
                .andExpect(jsonPath("$.endereco").value("Rua da fixture, 123"))
                .andExpect(jsonPath("$.imagens.length()").value(1))
                .andExpect(jsonPath("$.imagens[0].ambienteId").value(v.get("ambientes").get(0).get("id").longValue()))
                .andExpect(jsonPath("$.imagens[0].ambienteNome").value("Sala"))
                .andExpect(jsonPath("$.imagens[0].categoria").value("DETALHE"))
                .andExpect(jsonPath("$.imagens[0].protocoloItem").value("SALA_DETALHE"))
                .andExpect(jsonPath("$.imagens[0].dataUpload").value(org.hamcrest.Matchers.endsWith("Z")))
                .andExpect(jsonPath("$.dataCriacao").value(org.hamcrest.Matchers.endsWith("Z")))
                .andExpect(jsonPath("$.imagens[0].statusAnalise").value("PENDENTE"))
                .andExpect(jsonPath("$.imagens[0].url").doesNotExist()));
        long imageId = after.get("imagens").get(0).get("id").longValue();
        assertThat(after.get("imagens").get(0).get("conteudoUrl").asText())
                .isEqualTo("/api/vistorias/" + id + "/imagens/" + imageId + "/conteudo");
        assertThat(after.toString()).doesNotContain("diretorio-privado", "foto-fixture.jpg", "hash-fixture", "senha", "token");
    }
    @Test
    void recursoAusenteRetorna404() throws Exception {
        read(user(), Long.MAX_VALUE).andExpect(status().isNotFound()).andExpect(jsonPath("$.status").value(404))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
    }
    @Test
    void idInconversivelRetorna400() throws Exception {
        mvc.perform(get("/api/vistorias/invalido").header("Authorization", bearer(user())))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.status").value(400));
    }
    @Test
    void semJwtRetorna401SemConteudo() throws Exception {
        var v = create(user());
        mvc.perform(get("/api/vistorias/" + v.get("id").longValue())).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401)).andExpect(jsonPath("$.endereco").doesNotExist());
    }
    @Test
    void outroDonoRetorna403SemVazarRecurso() throws Exception {
        var v = create(user());
        var denied = read(user(), v.get("id").longValue()).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403)).andExpect(jsonPath("$.ambientes").doesNotExist())
                .andReturn().getResponse();
        assertThat(denied.getContentAsString()).doesNotContain("Rua da fixture", "Sala", "Cozinha", "clienteId");
    }
    @ParameterizedTest
    @EnumSource(VistoriaStatus.class)
    void donoConsultaEmTodosOsEstadosDoMvp(VistoriaStatus state) throws Exception {
        var owner = user(); long id = create(owner).get("id").longValue();
        mutate(id, stored -> stored.setStatus(state));
        read(owner, id).andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id))
                .andExpect(jsonPath("$.status").value(state.name()));
    }
    @ParameterizedTest
    @EnumSource(VistoriaStatus.class)
    void outroDonoNaoConsultaEmNenhumEstadoDoMvp(VistoriaStatus state) throws Exception {
        long id = create(user()).get("id").longValue();
        mutate(id, stored -> stored.setStatus(state));
        read(user(), id).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.ambientes").doesNotExist());
        assertThat(inspections.findById(id).orElseThrow().getStatus()).isEqualTo(state);
    }
    @Test
    void parecerRemovidoNaoAlteraVistoria() throws Exception {
        var owner = user(); long id = create(owner).get("id").longValue();
        mvc.perform(post("/api/vistorias/" + id + "/analisar")
                        .header("Authorization", bearer(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"parecer\":\"Aprovado\",\"aprovado\":true}"))
                .andExpect(status().isNotFound());
        assertThat(inspections.findById(id).orElseThrow().getStatus())
                .isEqualTo(VistoriaStatus.EM_RASCUNHO);
    }
    @Test
    void filaRemovidaNaoRetornaVistorias() throws Exception {
        var owner = user(); create(owner);
        mvc.perform(get("/api/vistorias/pendentes").header("Authorization", bearer(owner)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.content").doesNotExist());
    }
    @ParameterizedTest
    @ValueSource(strings = {"AGUARDANDO_ENGENHEIRO", "DEVOLVIDA_CLIENTE", "CONCLUIDA"})
    void filtroDeEstadoRetiradoRetorna400(String state) throws Exception {
        mvc.perform(get("/api/vistorias/minhas").param("status", state)
                        .header("Authorization", bearer(user())))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.content").doesNotExist());
    }
}
