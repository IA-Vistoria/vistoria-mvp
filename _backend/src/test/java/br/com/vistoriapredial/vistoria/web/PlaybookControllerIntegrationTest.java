package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.usuario.domain.Usuario;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.greaterThan;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:playbook-catalogo;MODE=Oracle;DB_CLOSE_DELAY=-1")
@AutoConfigureMockMvc
class PlaybookControllerIntegrationTest extends VistoriaIntegrationSupport {

    @Test
    void exigeAutenticacao() throws Exception {
        mvc.perform(get("/api/catalogo/verificacao")).andExpect(status().isUnauthorized());
    }

    @Test
    void devolveVersaoEEntradasComContratoEstavel() throws Exception {
        Usuario usuario = user();

        mvc.perform(get("/api/catalogo/verificacao").header("Authorization", bearer(usuario)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.versao").value("pb-1"))
                .andExpect(jsonPath("$.entradas.length()").value(greaterThan(10)))
                .andExpect(jsonPath("$.entradas[?(@.defeito == 'UMIDADE_MOFO' && @.elemento == null)].pergunta")
                        .value(org.hamcrest.Matchers.hasItem(containsString("Encoste a mão"))))
                .andExpect(jsonPath("$.entradas[?(@.defeito == null && @.elemento == null)].opcoes.length()").exists())
                .andExpect(jsonPath("$.entradas[0].opcoes[0].decisao").exists())
                .andExpect(header().string("Cache-Control", containsString("max-age=3600")))
                .andExpect(header().exists("ETag"));
    }

    @Test
    void respondeNotModifiedQuandoOEtagConfere() throws Exception {
        Usuario usuario = user();
        String etag = mvc.perform(get("/api/catalogo/verificacao").header("Authorization", bearer(usuario)))
                .andReturn().getResponse().getHeader("ETag");

        mvc.perform(get("/api/catalogo/verificacao").header("Authorization", bearer(usuario)).header("If-None-Match", etag))
                .andExpect(status().isNotModified());
    }
}
