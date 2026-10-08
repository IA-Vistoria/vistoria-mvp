package br.com.vistoriapredial.usuario.web;

import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"spring.datasource.url=jdbc:h2:mem:google-unconfigured;MODE=Oracle;DB_CLOSE_DELAY=-1",
        "google.oauth.client-id="})
@AutoConfigureMockMvc
class GoogleUnconfiguredIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired UsuarioRepository users;

    @Test
    void semConfiguracaoNegaLoginENaoFazChamadaExterna() throws Exception {
        mvc.perform(get("/api/config")).andExpect(status().isOk()).andExpect(jsonPath("$.googleClientId").value(""));
        mvc.perform(post("/api/auth/google").contentType(MediaType.APPLICATION_JSON).content("{\"idToken\":\"token-nao-enviado\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("Login com Google não está configurado neste ambiente"))
                .andExpect(jsonPath("$.token").doesNotExist());
        assertThat(users.count()).isZero();
    }
}
