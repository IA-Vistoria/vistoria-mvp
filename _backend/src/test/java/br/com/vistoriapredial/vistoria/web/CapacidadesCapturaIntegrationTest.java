package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.usuario.domain.Usuario;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Capacidade = flag ligada E provider com comparação real (mock explícito em teste). */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:capacidades-ligada;MODE=Oracle;DB_CLOSE_DELAY=-1",
        "app.captura.complemento.enabled=true"})
@AutoConfigureMockMvc
class CapacidadesCapturaIntegrationTest extends VistoriaIntegrationSupport {

    @Test
    void flagLigadaComProviderCapazExpoComplementoFotografico() throws Exception {
        Usuario owner = user();
        long id = create(owner).get("id").longValue();

        mvc.perform(get("/api/vistorias/" + id + "/capacidades").header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.complementoFotografico").value(true))
                .andExpect(jsonPath("$.*").value(org.hamcrest.Matchers.hasSize(1)));
    }

    @Test
    void outroClienteENaoAutenticadoNaoConsultam() throws Exception {
        Usuario owner = user();
        long id = create(owner).get("id").longValue();

        mvc.perform(get("/api/vistorias/" + id + "/capacidades").header("Authorization", bearer(user())))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/vistorias/" + id + "/capacidades")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/vistorias/999999/capacidades").header("Authorization", bearer(owner)))
                .andExpect(status().isNotFound());
    }
}
