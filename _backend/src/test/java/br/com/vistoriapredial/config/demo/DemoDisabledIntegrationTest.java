package br.com.vistoriapredial.config.demo;

import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"spring.datasource.url=jdbc:h2:mem:demo-disabled;MODE=Oracle;DB_CLOSE_DELAY=-1", "app.demo.mode=false"})
@AutoConfigureMockMvc
class DemoDisabledIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired UsuarioRepository users;
    @Autowired ApplicationContext context;

    @Test
    void flagDesligadaNaoRegistraSeederNemPermiteLogin() throws Exception {
        assertThat(context.getBeansOfType(DemoDataSeeder.class)).isEmpty();
        assertThat(users.findByEmail(DemoDataSeeder.DEMO_EMAIL)).isEmpty();
        mvc.perform(get("/api/config")).andExpect(status().isOk()).andExpect(jsonPath("$.demoMode").value(false));
        mvc.perform(post("/api/auth/demo-login")).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("Modo demo desativado."))
                .andExpect(jsonPath("$.token").doesNotExist());
    }
}
