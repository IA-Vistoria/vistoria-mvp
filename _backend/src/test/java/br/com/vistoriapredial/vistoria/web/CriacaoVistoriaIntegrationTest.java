package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.vistoria.domain.TipoImovel;
import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:criacao-vistoria;MODE=Oracle;DB_CLOSE_DELAY=-1")
@AutoConfigureMockMvc
class CriacaoVistoriaIntegrationTest extends VistoriaIntegrationSupport {
    @Test
    void criaDonoEnderecoTipoRoteiroEDefaultsPersistidos() throws Exception {
        var owner = user();
        var created = create(owner);
        long id = created.get("id").longValue();
        assertThat(created.get("clienteId").longValue()).isEqualTo(owner.getId());
        var stored = inspections.findById(id).orElseThrow();
        assertThat(stored.getCliente().getId()).isEqualTo(owner.getId());
        assertThat(stored.getEndereco()).isEqualTo("Rua da fixture, 123");
        assertThat(stored.getTipoImovel()).isEqualTo(TipoImovel.APARTAMENTO);
        assertThat(stored.getStatus()).isEqualTo(VistoriaStatus.EM_RASCUNHO);
        assertThat(stored.getVersion()).isZero();
        assertThat(stored.getDataCriacao()).isNotNull();
        assertThat(stored.getDataConclusao()).isNull();
        assertThat(stored.getPreLaudoIa()).isNull();
        assertThat(stored.getImagens()).isEmpty();
        read(owner, id).andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id)).andExpect(jsonPath("$.clienteId").value(owner.getId()))
                .andExpect(jsonPath("$.endereco").value("Rua da fixture, 123"))
                .andExpect(jsonPath("$.tipoImovel").value("APARTAMENTO"))
                .andExpect(jsonPath("$.status").value("EM_RASCUNHO"))
                .andExpect(jsonPath("$.version").value(0)).andExpect(jsonPath("$.dataCriacao").isNotEmpty())
                .andExpect(jsonPath("$.dataConclusao").isEmpty()).andExpect(jsonPath("$.analiseIa").isEmpty())
                .andExpect(jsonPath("$.manifestacoes").isEmpty()).andExpect(jsonPath("$.imagens").isEmpty())
                .andExpect(jsonPath("$.ambientes.length()").value(2))
                .andExpect(jsonPath("$.ambientes[0].id").isNumber()).andExpect(jsonPath("$.ambientes[0].tipo").value("SALA"))
                .andExpect(jsonPath("$.ambientes[0].nome").value("Sala")).andExpect(jsonPath("$.ambientes[0].ordem").value(0))
                .andExpect(jsonPath("$.ambientes[1].id").isNumber()).andExpect(jsonPath("$.ambientes[1].tipo").value("COZINHA"))
                .andExpect(jsonPath("$.ambientes[1].nome").value("Cozinha")).andExpect(jsonPath("$.ambientes[1].ordem").value(1));
    }

    @ParameterizedTest
    @ValueSource(strings = {"endereco", "tipoImovel", "ambientes"})
    void camposObrigatoriosAusentesNaoPersistem(String field) throws Exception {
        var input = new HashMap<>(payload()); input.remove(field);
        long before = inspections.count();
        create(user(), input).andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errors[0].pointer").value("#/" + field));
        assertThat(inspections.count()).isEqualTo(before);
    }

    @Test
    void dtoAninhadoInvalidoRetorna422SemPersistir() throws Exception {
        var input = new HashMap<>(payload()); input.put("ambientes", List.of(Map.of("tipo", "SALA", "nome", "a")));
        long before = inspections.count();
        create(user(), input).andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errors[0].pointer").value("#/ambientes/0/nome"));
        assertThat(inspections.count()).isEqualTo(before);
    }

    @ParameterizedTest
    @ValueSource(strings = {"{", "{\"endereco\":\"fixture\",\"tipoImovel\":\"INVALIDO\"}"})
    void jsonOuEnumInvalidoRetorna400(String body) throws Exception {
        long before = inspections.count();
        mvc.perform(post("/api/vistorias").header("Authorization", bearer(user()))
                .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.status").value(400));
        assertThat(inspections.count()).isEqualTo(before);
    }

    @Test
    void semJwtNaoCria() throws Exception {
        long before = inspections.count();
        mvc.perform(post("/api/vistorias").contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsBytes(payload())))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.status").value(401));
        assertThat(inspections.count()).isEqualTo(before);
    }
}
