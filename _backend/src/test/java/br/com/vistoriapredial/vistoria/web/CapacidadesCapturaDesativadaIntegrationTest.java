package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.usuario.domain.Usuario;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Sem a flag (default desligado), nem um provider capaz habilita o recurso. */
@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:capacidades-desligada;MODE=Oracle;DB_CLOSE_DELAY=-1")
@AutoConfigureMockMvc
class CapacidadesCapturaDesativadaIntegrationTest extends VistoriaIntegrationSupport {

    @Test
    void padraoDesligadoMesmoComProviderCapaz() throws Exception {
        Usuario owner = user();
        long id = create(owner).get("id").longValue();

        mvc.perform(get("/api/vistorias/" + id + "/capacidades").header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.complementoFotografico").value(false));
    }
}
