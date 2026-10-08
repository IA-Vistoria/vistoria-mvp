package br.com.vistoriapredial.config.security;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContextInitializer;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ContextConfiguration;
import org.springframework.test.web.servlet.MockMvc;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ContextConfiguration(initializers = DeployCorsIntegrationTest.DeployEnvInitializer.class)
class DeployCorsIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @ParameterizedTest
    @ValueSource(strings = {"https://vistoria-app.com", "https://www.vistoria-app.com"})
    void origemRealRecebeErroJsonDeCredencialEmVezDeFalhaCors(String origin) throws Exception {
        mockMvc.perform(post("/api/auth/login").header(HttpHeaders.ORIGIN, origin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"ausente@example.test\",\"senha\":\"SenhaInvalida123!\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, origin));
    }

    @ParameterizedTest
    @ValueSource(strings = {"https://vistoria-app.com", "https://www.vistoria-app.com"})
    void preflightAceitaAuthorizationEContentTypeNaOrigemReal(String origin) throws Exception {
        mockMvc.perform(options("/api/auth/google").header(HttpHeaders.ORIGIN, origin)
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "Authorization,Content-Type"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, origin))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_HEADERS, "Authorization, Content-Type"));
    }

    @Test
    void origemExternaContinuaBloqueada() throws Exception {
        mockMvc.perform(post("/api/auth/login").header(HttpHeaders.ORIGIN, "https://externo.test")
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isForbidden())
                .andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN));
    }

    @ParameterizedTest
    @ValueSource(strings = {"https://vistoria-app.com", "https://www.vistoria-app.com"})
    void origemRealAtravessaCorsMasNaoIgnoraAutenticacao(String origin) throws Exception {
        mockMvc.perform(post("/api/vistorias").header(HttpHeaders.ORIGIN, origin)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));
    }

    static class DeployEnvInitializer implements ApplicationContextInitializer<ConfigurableApplicationContext> {
        @Override
        public void initialize(ConfigurableApplicationContext context) {
            try {
                Path dir = Files.createTempDirectory("vistoria-deploy-cors-");
                Path envFile = dir.resolve(".env");
                ProcessBuilder process = new ProcessBuilder("python3",
                        Path.of("../_infra/scripts/update-deploy-env.py").toAbsolutePath().toString(),
                        envFile.toString());
                process.environment().remove("CORS_ALLOWED_ORIGINS");
                process.environment().keySet().removeIf(key -> key.startsWith("DB_") ||
                        key.equals("GOOGLE_CLIENT_ID") || key.equals("JPA_PLATFORM") || key.equals("FLYWAY_LOCATIONS"));
                int exit = process.inheritIO().start().waitFor();
                if (exit != 0) {
                    throw new IllegalStateException("Gerador do .env falhou: " + exit);
                }
                String origins = Files.readAllLines(envFile).stream()
                        .filter(line -> line.startsWith("CORS_ALLOWED_ORIGINS="))
                        .findFirst().orElseThrow().substring("CORS_ALLOWED_ORIGINS=".length());
                context.getEnvironment().getPropertySources().addFirst(
                        new org.springframework.core.env.MapPropertySource("deploy-test", Map.of("app.cors.allowed-origins", origins)));
                Files.delete(envFile);
                Files.delete(dir);
            } catch (Exception exception) {
                throw new IllegalStateException("Não foi possível provar a configuração do deploy", exception);
            }
        }
    }
}
