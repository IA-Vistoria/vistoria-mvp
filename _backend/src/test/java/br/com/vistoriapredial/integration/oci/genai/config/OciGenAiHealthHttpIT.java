package br.com.vistoriapredial.integration.oci.genai.config;

import br.com.vistoriapredial.config.security.JwtService;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import java.util.UUID;
import com.oracle.bmc.auth.AbstractAuthenticationDetailsProvider;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.beans.factory.annotation.Autowired;

import static org.mockito.Mockito.mock;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Import(OciGenAiHealthHttpIT.Fixture.class)
class OciGenAiHealthHttpIT {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private UsuarioRepository usuarios;

    @Test
    void beanConfiguradoRespondePorHttpComAutenticacaoReal() throws Exception {
        mockMvc.perform(get("/api/health/ia")
                        .header("Authorization", "Bearer " + tokenValido()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.provider").value("oci"))
                .andExpect(jsonPath("$.configured").value(true))
                .andExpect(jsonPath("$.externalCallPerformed").value(false));
    }

    @Test
    void beanConfiguradoContinuaProtegidoSemJwt() throws Exception {
        mockMvc.perform(get("/api/health/ia"))
                .andExpect(status().isUnauthorized());
    }

    private String tokenValido() {
        Usuario usuario = usuarios.saveAndFlush(new Usuario("Health fixture",
                UUID.randomUUID() + "@example.test", "fixture-hash", PerfilEnum.ROLE_CLIENTE));
        return jwtService.generateToken(usuario.getEmail(), usuario.getId(), "ROLE_CLIENTE");
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class Fixture {

        @Bean
        OciGenAiConfigCheck ociGenAiConfigCheck() {
            OciGenAiProperties properties = new OciGenAiProperties();
            properties.setCompartmentId("ocid1.compartment.oc1..fixture");
            return new OciGenAiConfigCheck(
                    properties,
                    mock(AbstractAuthenticationDetailsProvider.class));
        }

        @Bean
        OciGenAiHealthController ociGenAiHealthController(OciGenAiConfigCheck check) {
            return new OciGenAiHealthController(check);
        }
    }
}
