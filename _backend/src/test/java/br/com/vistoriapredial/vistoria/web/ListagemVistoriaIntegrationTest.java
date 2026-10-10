package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.support.TransactionTemplate;
import jakarta.persistence.EntityManager;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.LocalDateTime;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:listagem-vistoria;MODE=Oracle;DB_CLOSE_DELAY=-1")
@AutoConfigureMockMvc
class ListagemVistoriaIntegrationTest extends VistoriaIntegrationSupport {
    @Autowired EntityManager entityManager;
    ResultActions list(Usuario owner, String query) throws Exception {
        return mvc.perform(get("/api/vistorias/minhas" + query).header("Authorization", bearer(owner)));
    }
    @Test
    void paginaOrdenaEmpatePorIdEIsolaDono() throws Exception {
        var owner = user(); var other = user();
        var ownIds = new ArrayList<Long>();
        for (int i = 0; i < 3; i++) ownIds.add(create(owner).get("id").longValue());
        long otherId = create(other).get("id").longValue();
        new TransactionTemplate(transactions).executeWithoutResult(tx -> {
            for (Long id : ownIds) entityManager.createNativeQuery("update tb_vistoria set data_criacao = :date where id = :id")
                    .setParameter("date", LocalDateTime.of(2026, 1, 1, 12, 0)).setParameter("id", id).executeUpdate();
        });
        var first = json(list(owner, "?page=0&size=2&sort=endereco,asc").andExpect(status().isOk())
                .andExpect(jsonPath("$.pagina").value(0)).andExpect(jsonPath("$.tamanho").value(2))
                .andExpect(jsonPath("$.totalElementos").value(3)).andExpect(jsonPath("$.totalPaginas").value(2)));
        assertThat(first.get("content").get(0).get("id").longValue()).isEqualTo(ownIds.get(2));
        assertThat(first.get("content").get(1).get("id").longValue()).isEqualTo(ownIds.get(1));
        var second = json(list(owner, "?page=1&size=2").andExpect(status().isOk()));
        assertThat(second.get("content").size()).isEqualTo(1);
        assertThat(second.get("content").get(0).get("id").longValue()).isEqualTo(ownIds.get(0));
        assertThat(first).isEqualTo(json(list(owner, "?page=0&size=2")));
        assertThat(first.toString()).doesNotContain("\"id\":" + otherId + ",");
        assertThat(first.get("content").get(0).get("clienteId").longValue()).isEqualTo(owner.getId());
    }
    @Test
    void filtraStatusEPreservaTotalDono() throws Exception {
        var owner = user(); var draft = create(owner); var failed = create(owner);
        mutate(failed.get("id").longValue(), v -> v.setStatus(VistoriaStatus.FALHA_IA));
        var other = create(user()); mutate(other.get("id").longValue(), v -> v.setStatus(VistoriaStatus.FALHA_IA));
        list(owner, "?status=FALHA_IA").andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElementos").value(1)).andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].id").value(failed.get("id").longValue()))
                .andExpect(jsonPath("$.content[0].status").value("FALHA_IA"));
        list(owner, "?status=EM_RASCUNHO").andExpect(jsonPath("$.content[0].id").value(draft.get("id").longValue()));
    }
    @Test
    void clienteSemDadosTemPaginaVaziaComDefaults() throws Exception {
        list(user(), "").andExpect(status().isOk()).andExpect(jsonPath("$.content").isEmpty())
                .andExpect(jsonPath("$.pagina").value(0)).andExpect(jsonPath("$.tamanho").value(10))
                .andExpect(jsonPath("$.totalElementos").value(0)).andExpect(jsonPath("$.totalPaginas").value(0));
    }
    @Test
    void paginaAlemDoFimPreservaTotal() throws Exception {
        var owner = user(); create(owner);
        list(owner, "?page=9&size=2").andExpect(status().isOk()).andExpect(jsonPath("$.content").isEmpty())
                .andExpect(jsonPath("$.pagina").value(9)).andExpect(jsonPath("$.totalElementos").value(1));
    }
    @Test
    void filtraAtivasExcluindoRelatorioDisponivel() throws Exception {
        var owner = user();
        var draft = create(owner);
        var inReview = create(owner);
        mutate(inReview.get("id").longValue(), v -> v.setStatus(VistoriaStatus.REVISAO_PENDENTE));
        var done = create(owner);
        mutate(done.get("id").longValue(), v -> v.setStatus(VistoriaStatus.RELATORIO_DISPONIVEL));

        var res = list(owner, "?ativas=true").andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElementos").value(2))
                .andExpect(jsonPath("$.content.length()").value(2));
        var content = json(res).get("content");
        List<Long> ids = List.of(content.get(0).get("id").longValue(), content.get(1).get("id").longValue());
        assertThat(ids).containsExactlyInAnyOrder(draft.get("id").longValue(), inReview.get("id").longValue());
    }

    @Test
    void combinarStatusEAtivasRetorna400() throws Exception {
        list(user(), "?status=EM_RASCUNHO&ativas=true").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @ParameterizedTest @ValueSource(strings = {"?status=INVALIDO", "?page=abc", "?size=abc", "?page=-1", "?size=0"})
    void parametrosInvalidosRetornam400(String query) throws Exception {
        list(user(), query).andExpect(status().isBadRequest()).andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.content").doesNotExist());
    }
}
