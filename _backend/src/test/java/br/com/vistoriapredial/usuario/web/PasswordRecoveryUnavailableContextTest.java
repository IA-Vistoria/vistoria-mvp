package br.com.vistoriapredial.usuario.web;

import br.com.vistoriapredial.usuario.application.PasswordMailSender;
import br.com.vistoriapredial.usuario.application.UnavailablePasswordMailSender;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import org.springframework.http.MediaType;

@SpringBootTest(properties = {
        "spring.profiles.active=demo,e2e",
        "spring.datasource.url=jdbc:h2:mem:mail-unavailable-context;MODE=Oracle;DB_CLOSE_DELAY=-1",
        "app.ia.provider=mock", "app.demo.mode=false", "app.password-recovery.smtp.enabled=false"
})
@AutoConfigureMockMvc
class PasswordRecoveryUnavailableContextTest {
    @Autowired MockMvc mvc;
    @Autowired PasswordMailSender mail;

    @Test
    void iniciaSemSmtpEConfigPublicaContinuaDisponivel() throws Exception {
        assertThat(mail).isInstanceOf(UnavailablePasswordMailSender.class);
        assertThat(mail.isAvailable()).isFalse();
        mvc.perform(get("/api/config")).andExpect(status().isOk());
    }

    @Test
    void recuperacaoIndisponivelTemMesmo503ParaTodos() throws Exception {
        for (String email : new String[]{"local@example.test", "missing@example.test"}) {
            mvc.perform(post("/api/auth/password-recovery-requests")
                    .contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"" + email + "\"}"))
                    .andExpect(status().isServiceUnavailable())
                    .andExpect(content().contentTypeCompatibleWith("application/problem+json"))
                    .andExpect(jsonPath("$.status").value(503));
        }
    }
}
