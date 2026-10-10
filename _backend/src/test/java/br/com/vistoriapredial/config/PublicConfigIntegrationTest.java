package br.com.vistoriapredial.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"spring.datasource.url=jdbc:h2:mem:public-config;MODE=Oracle;DB_CLOSE_DELAY=-1",
        "google.oauth.client-id=config-publico.apps.googleusercontent.com", "app.demo.mode=false"})
@AutoConfigureMockMvc
class PublicConfigIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;

    @Test
    void retornaSomenteFlagsPublicasSemJwt() throws Exception {
        var response = mvc.perform(get("/api/config"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.demoMode").value(false))
                .andExpect(jsonPath("$.googleClientId").value("config-publico.apps.googleusercontent.com"))
                .andReturn().getResponse();
        var fields = mapper.readTree(response.getContentAsString());
        assertThat(fields.size()).isEqualTo(4);
        assertThat(fields.has("recuperacaoSenhaDisponivel")).isTrue();
        assertThat(fields.has("emailSuporte")).isTrue();
        assertThat(fields.has("jwtSecret")).isFalse();
        assertThat(fields.has("password")).isFalse();
        assertThat(fields.has("codigoConvite")).isFalse();
    }
}
