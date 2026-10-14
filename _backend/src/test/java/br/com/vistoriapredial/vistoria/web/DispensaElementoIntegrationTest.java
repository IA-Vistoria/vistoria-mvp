package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "spring.datasource.url=jdbc:h2:mem:dispensa-elemento;MODE=Oracle;DB_CLOSE_DELAY=-1")
@AutoConfigureMockMvc
class DispensaElementoIntegrationTest extends VistoriaIntegrationSupport {

    @Test
    void dispensarItemDoCatalogoRetornaAmbienteComDispensa() throws Exception {
        Usuario cliente = user();
        JsonNode vistoria = criarQuarto(cliente);
        long vistoriaId = vistoria.get("id").longValue();
        long ambienteId = vistoria.get("ambientes").get(0).get("id").longValue();

        JsonNode resposta = json(dispensar(cliente, vistoriaId, ambienteId, List.of("JANELA_ESQUADRIA"))
                .andExpect(status().isOk()));

        assertThat(resposta.get("ambientes").get(0).get("elementosDispensados"))
                .extracting(JsonNode::asText)
                .containsExactly("JANELA_ESQUADRIA");
    }

    @Test
    void listaVaziaDesfazDispensa() throws Exception {
        Usuario cliente = user();
        JsonNode vistoria = criarQuarto(cliente);
        long vistoriaId = vistoria.get("id").longValue();
        long ambienteId = vistoria.get("ambientes").get(0).get("id").longValue();
        dispensar(cliente, vistoriaId, ambienteId, List.of("JANELA_ESQUADRIA"))
                .andExpect(status().isOk());

        JsonNode resposta = json(dispensar(cliente, vistoriaId, ambienteId, List.of())
                .andExpect(status().isOk()));

        assertThat(resposta.get("ambientes").get(0).get("elementosDispensados")).isEmpty();
    }

    @Test
    void itemForaDoCatalogoRetorna422SemGravar() throws Exception {
        Usuario cliente = user();
        JsonNode vistoria = criarQuarto(cliente);
        long vistoriaId = vistoria.get("id").longValue();
        long ambienteId = vistoria.get("ambientes").get(0).get("id").longValue();

        dispensar(cliente, vistoriaId, ambienteId, List.of("TANQUE"))
                .andExpect(status().isUnprocessableEntity());

        JsonNode persistida = json(read(cliente, vistoriaId).andExpect(status().isOk()));
        assertThat(persistida.get("ambientes").get(0).get("elementosDispensados")).isEmpty();
    }

    @Test
    void vistoriaSubmetidaRetorna409SemGravar() throws Exception {
        Usuario cliente = user();
        JsonNode vistoria = criarQuarto(cliente);
        long vistoriaId = vistoria.get("id").longValue();
        long ambienteId = vistoria.get("ambientes").get(0).get("id").longValue();
        mutate(vistoriaId, item -> item.setStatus(VistoriaStatus.AGUARDANDO_IA));

        dispensar(cliente, vistoriaId, ambienteId, List.of("JANELA_ESQUADRIA"))
                .andExpect(status().isConflict());

        JsonNode persistida = json(read(cliente, vistoriaId).andExpect(status().isOk()));
        assertThat(persistida.get("ambientes").get(0).get("elementosDispensados")).isEmpty();
    }

    @Test
    void vistoriaDeOutroClienteRetorna404() throws Exception {
        Usuario cliente = user();
        JsonNode vistoria = criarQuarto(cliente);
        long vistoriaId = vistoria.get("id").longValue();
        long ambienteId = vistoria.get("ambientes").get(0).get("id").longValue();

        dispensar(user(), vistoriaId, ambienteId, List.of("JANELA_ESQUADRIA"))
                .andExpect(status().isNotFound());
    }

    @Test
    void ambienteDeOutraVistoriaRetorna404() throws Exception {
        Usuario cliente = user();
        JsonNode primeira = criarQuarto(cliente);
        JsonNode segunda = criarQuarto(cliente);
        long primeiraId = primeira.get("id").longValue();
        long ambienteDaSegunda = segunda.get("ambientes").get(0).get("id").longValue();

        dispensar(cliente, primeiraId, ambienteDaSegunda, List.of("JANELA_ESQUADRIA"))
                .andExpect(status().isNotFound());
    }

    private JsonNode criarQuarto(Usuario cliente) throws Exception {
        return json(create(cliente, Map.of(
                "endereco", "Rua da fixture, 123",
                "tipoImovel", "APARTAMENTO",
                "ambientes", List.of(Map.of("tipo", "QUARTO", "nome", "Quarto"))))
                .andExpect(status().isCreated()));
    }

    private ResultActions dispensar(Usuario cliente, long vistoriaId, long ambienteId, List<String> elementos)
            throws Exception {
        return mvc.perform(put("/api/vistorias/{vistoriaId}/ambientes/{ambienteId}/elementos-dispensados", vistoriaId, ambienteId)
                .header("Authorization", bearer(cliente))
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsBytes(Map.of("elementos", elementos))));
    }
}
