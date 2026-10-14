package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.usuario.domain.Usuario;
import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.ResultActions;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Listagem por grupo (A16/AC-21): agendadas e em andamento são filtradas,
 * ordenadas e contadas no servidor, sem depender da primeira página.
 */
@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:listagem-jornada;MODE=Oracle;DB_CLOSE_DELAY=-1")
@AutoConfigureMockMvc
class ListagemJornadaIntegrationTest extends VistoriaIntegrationSupport {

    private long criar(Usuario owner, String dataVistoria) throws Exception {
        Map<String, Object> payload = new HashMap<>(payload());
        if (dataVistoria != null) payload.put("dataVistoria", dataVistoria);
        return json(create(owner, payload).andExpect(status().isCreated())).get("id").longValue();
    }

    // A API aceita datas entre um ano atrás e dois anos à frente.
    private static String emDias(int dias) {
        return java.time.OffsetDateTime.now(java.time.ZoneOffset.UTC).plusDays(dias).withNano(0).toString();
    }

    private ResultActions listar(Usuario owner, String query) throws Exception {
        return mvc.perform(get("/api/vistorias/minhas?" + query).header("Authorization", bearer(owner)));
    }

    private List<Long> ids(JsonNode pagina) {
        List<Long> ids = new ArrayList<>();
        pagina.get("content").forEach(item -> ids.add(item.get("id").longValue()));
        return ids;
    }

    @Test
    void agendadasEmPaginasPosterioresSaoContadasEOrdenadasNoServidor() throws Exception {
        Usuario owner = user();
        // Agendadas criadas primeiro: na ordem legada (mais recentes antes) ficam depois da página 0.
        long tarde = criar(owner, emDias(90));
        long cedo = criar(owner, emDias(10));
        long meio = criar(owner, emDias(40));
        long passada = criar(owner, emDias(-10));
        for (int i = 0; i < 52; i++) criar(owner, null);

        JsonNode legado = json(listar(owner, "ativas=true&page=0&size=50").andExpect(status().isOk()));
        assertThat(ids(legado)).doesNotContain(tarde, cedo, meio);
        assertThat(legado.get("totalElementos").intValue()).isEqualTo(56);

        JsonNode agendadas0 = json(listar(owner, "grupo=AGENDADA&page=0&size=2").andExpect(status().isOk()));
        JsonNode agendadas1 = json(listar(owner, "grupo=AGENDADA&page=1&size=2").andExpect(status().isOk()));
        assertThat(agendadas0.get("totalElementos").intValue()).isEqualTo(3);
        assertThat(ids(agendadas0)).containsExactly(cedo, meio);
        assertThat(ids(agendadas1)).containsExactly(tarde);

        JsonNode andamento = json(listar(owner, "grupo=ANDAMENTO&page=0&size=50").andExpect(status().isOk()));
        assertThat(andamento.get("totalElementos").intValue()).isEqualTo(53);
        assertThat(ids(andamento)).doesNotContain(tarde, cedo, meio);
        JsonNode andamento1 = json(listar(owner, "grupo=ANDAMENTO&page=1&size=50").andExpect(status().isOk()));
        assertThat(ids(andamento1)).contains(passada);

        Set<Long> unicos = new HashSet<>(ids(andamento));
        unicos.addAll(ids(andamento1));
        assertThat(unicos).hasSize(53);
    }

    @Test
    void outroClienteNaoApareceEmNenhumGrupo() throws Exception {
        Usuario owner = user();
        Usuario outro = user();
        criar(outro, emDias(10));
        criar(outro, null);
        long meu = criar(owner, emDias(10));

        JsonNode agendadas = json(listar(owner, "grupo=AGENDADA&page=0&size=10").andExpect(status().isOk()));
        assertThat(ids(agendadas)).containsExactly(meu);
        JsonNode andamento = json(listar(owner, "grupo=ANDAMENTO&page=0&size=10").andExpect(status().isOk()));
        assertThat(andamento.get("totalElementos").intValue()).isZero();
    }

    @Test
    void filtroInvalidoOuCombinadoRespondeProblemDetail() throws Exception {
        Usuario owner = user();
        listar(owner, "grupo=QUALQUER&page=0&size=10")
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith("application/problem+json"));
        listar(owner, "grupo=AGENDADA&ativas=true&page=0&size=10")
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith("application/problem+json"));
        listar(owner, "grupo=AGENDADA&status=EM_RASCUNHO&page=0&size=10")
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith("application/problem+json"));
    }
}
