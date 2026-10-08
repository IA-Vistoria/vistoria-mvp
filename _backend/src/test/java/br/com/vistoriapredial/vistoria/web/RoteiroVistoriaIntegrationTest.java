package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.vistoria.domain.*;
import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

import java.time.LocalDateTime;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:roteiro-vistoria;MODE=Oracle;DB_CLOSE_DELAY=-1")
@AutoConfigureMockMvc
class RoteiroVistoriaIntegrationTest extends VistoriaIntegrationSupport {
    Map<String, Object> item(JsonNode room, String name) {
        return Map.of("id", room.get("id").longValue(), "tipo", room.get("tipo").asText(), "nome", name);
    }
    Map<String, Object> update(JsonNode v, List<?> rooms) {
        return new HashMap<>(Map.of("version", v.get("version").longValue(), "tipoImovel", "CASA", "ambientes", rooms));
    }
    ResultActions edit(br.com.vistoriapredial.usuario.domain.Usuario owner, long id, Object input) throws Exception {
        return mvc.perform(put("/api/vistorias/" + id + "/roteiro").header("Authorization", bearer(owner))
                .contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsBytes(input)));
    }
    void unchanged(br.com.vistoriapredial.usuario.domain.Usuario owner, JsonNode before) throws Exception {
        var after = json(read(owner, before.get("id").longValue()).andExpect(status().isOk()));
        assertThat(after.get("ambientes")).isEqualTo(before.get("ambientes"));
        assertThat(after.get("tipoImovel")).isEqualTo(before.get("tipoImovel"));
        assertThat(after.get("version")).isEqualTo(before.get("version"));
    }
    @Test
    void reordenaRenomeiaIncluiRemoveComLeituraAposCommit() throws Exception {
        var owner = user(); var v = create(owner); long id = v.get("id").longValue();
        long keptId = v.get("ambientes").get(1).get("id").longValue();
        var edited = json(edit(owner, id, update(v, List.of(item(v.get("ambientes").get(1), "Cozinha nova"),
                Map.of("tipo", "QUARTO", "nome", "Quarto novo")))).andExpect(status().isOk()));
        assertThat(edited.get("version").longValue()).isGreaterThan(v.get("version").longValue());
        var after = json(read(owner, id).andExpect(status().isOk()));
        assertThat(after.get("tipoImovel").asText()).isEqualTo("CASA");
        assertThat(after.get("ambientes").size()).isEqualTo(2);
        assertThat(after.get("ambientes").get(0).get("id").longValue()).isEqualTo(keptId);
        assertThat(after.get("ambientes").get(0).get("nome").asText()).isEqualTo("Cozinha nova");
        assertThat(after.get("ambientes").get(0).get("ordem").intValue()).isZero();
        assertThat(after.get("ambientes").get(1).get("tipo").asText()).isEqualTo("QUARTO");
        assertThat(after.get("ambientes").get(1).get("nome").asText()).isEqualTo("Quarto novo");
        assertThat(after.get("ambientes").get(1).get("ordem").intValue()).isEqualTo(1);
        assertThat(after.get("ambientes").get(1).get("id").longValue()).isNotEqualTo(v.get("ambientes").get(0).get("id").longValue());
    }
    @ParameterizedTest @ValueSource(strings = {"duplicado", "alheio", "nomeDuplicado"})
    void rejeitaIdsENomesInvalidosSemAlterarGrafo(String scenario) throws Exception {
        var owner = user(); var v = create(owner);
        var first = item(v.get("ambientes").get(0), "Sala nova");
        Map<String,Object> second = switch (scenario) {
            case "alheio" -> item(create(owner).get("ambientes").get(0), "Outra sala");
            case "nomeDuplicado" -> item(v.get("ambientes").get(1), " sala NOVA ");
            default -> first;
        };
        edit(owner, v.get("id").longValue(), update(v, List.of(first, second)))
                .andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.status").value(422));
        unchanged(owner, v);
    }
    @ParameterizedTest @ValueSource(strings = {"version", "zeroAmbientes", "31Ambientes", "nomeLongo", "idNegativo", "nulo"})
    void dtoInvalidoNaoAlteraGrafo(String scenario) throws Exception {
        var owner = user(); var v = create(owner);
        var room = new HashMap<>(item(v.get("ambientes").get(0), "Sala"));
        var input = update(v, List.of(room));
        switch (scenario) {
            case "version" -> input.remove("version");
            case "zeroAmbientes" -> input.put("ambientes", List.of());
            case "31Ambientes" -> input.put("ambientes", Collections.nCopies(31, room));
            case "nomeLongo" -> room.put("nome", "s".repeat(61));
            case "idNegativo" -> room.put("id", -1);
            case "nulo" -> input.put("ambientes", Arrays.asList((Object) null));
        }
        edit(owner, v.get("id").longValue(), input).andExpect(status().isUnprocessableEntity());
        unchanged(owner, v);
    }
    @Test
    void criacaoTambemRejeitaAmbienteNuloNaBorda() throws Exception {
        var input = new HashMap<>(payload()); input.put("ambientes", Arrays.asList((Object) null));
        long before = inspections.count();
        create(user(), input).andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errors[0].pointer").value("#/ambientes/0"));
        assertThat(inspections.count()).isEqualTo(before);
    }
    @Test
    void removerAmbienteComFotoRetorna409SemAlterarGrafo() throws Exception {
        var owner = user(); var v = create(owner); long id = v.get("id").longValue();
        mutate(id, stored -> stored.getImagens().add(new ImagemVistoria(stored, stored.getAmbientes().get(0),
                CategoriaEvidencia.VISAO_GERAL, "fixture-nao-lida.jpg", LocalDateTime.now())));
        v = json(read(owner, id));
        edit(owner, id, update(v, List.of(item(v.get("ambientes").get(1), "Cozinha"))))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.status").value(409));
        unchanged(owner, v);
        assertThat(inspections.findById(id).orElseThrow().getImagens()).hasSize(1);
    }
    @Test
    void versaoAntigaRetorna409SemSobrescreverAlteracao() throws Exception {
        var owner = user(); var v = create(owner); long id = v.get("id").longValue();
        edit(owner, id, update(v, List.of(item(v.get("ambientes").get(0), "Sala nova")))).andExpect(status().isOk());
        var current = json(read(owner, id));
        edit(owner, id, update(v, List.of(item(v.get("ambientes").get(0), "Sobrescrever")))).andExpect(status().isConflict());
        unchanged(owner, current);
    }
    @Test
    void foraDeRascunhoRetorna409SemAlterarGrafo() throws Exception {
        var owner = user(); var v = create(owner); long id = v.get("id").longValue();
        mutate(id, stored -> stored.setStatus(VistoriaStatus.AGUARDANDO_IA));
        v = json(read(owner, id));
        edit(owner, id, update(v, List.of(item(v.get("ambientes").get(0), "Sala nova")))).andExpect(status().isConflict());
        unchanged(owner, v);
    }
    @Test
    void outroDonoNegadoSemAlterarGrafo() throws Exception {
        var owner = user(); var v = create(owner);
        edit(user(), v.get("id").longValue(), update(v, List.of(item(v.get("ambientes").get(0), "Sala nova"))))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.status").value(403));
        unchanged(owner, v);
    }
}
