package br.com.vistoriapredial.config;

import org.junit.jupiter.api.Test;
import br.com.vistoriapredial.integration.gemini.GeminiConfiguration;
import br.com.vistoriapredial.integration.gemini.GeminiIntegrationService;
import br.com.vistoriapredial.storage.StorageService;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Clock;
import static org.mockito.Mockito.mock;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Properties;

import static org.assertj.core.api.Assertions.assertThat;

class GeminiConfigurationTest {
    private ApplicationContextRunner context() {
        return new ApplicationContextRunner().withUserConfiguration(GeminiConfiguration.class)
                .withBean(StorageService.class, () -> mock(StorageService.class))
                .withBean(ObjectMapper.class, ObjectMapper::new)
                .withBean(AnaliseVistoriaDocumentFactory.class, () -> mock(AnaliseVistoriaDocumentFactory.class))
                .withBean(Clock.class, Clock::systemUTC)
                .withPropertyValues("gemini.model-id=gemini-3.8-flash", "gemini.connect-timeout-ms=5000",
                        "gemini.read-timeout-ms=30000", "gemini.max-attempts=2", "gemini.retry-delay-ms=0");
    }

    @Test
    void selecaoGeminiNaoRequerCredenciaisOci() {
        context().withPropertyValues("app.ia.provider=gemini", "gemini.api-key=ficticia")
                .run(ctx -> assertThat(ctx).hasNotFailed().hasSingleBean(GeminiIntegrationService.class));
    }

    @Test
    void naoAtivaGeminiSemSelecaoExplicita() {
        context().withPropertyValues("app.ia.provider=oci")
                .run(ctx -> assertThat(ctx).hasNotFailed().doesNotHaveBean(GeminiIntegrationService.class));
    }

    @Test
    void chaveAusenteImpedeBootSemEnviarRequisicao() {
        context().withPropertyValues("app.ia.provider=gemini", "gemini.api-key=")
                .run(ctx -> assertThat(ctx).hasFailed());
    }
    @Test
    void chaveGeminiEhExternaAoCodigoEOracleContinuaPadrao() throws Exception {
        Properties config = new Properties();
        try (var input = Files.newInputStream(Path.of("src/main/resources/application.properties"))) {
            config.load(input);
        }
        assertThat(config.getProperty("gemini.api-key")).isEqualTo("${GEMINI_API_KEY:}");
        assertThat(config.getProperty("app.ia.provider")).isEqualTo("${APP_IA_PROVIDER:oci}");
    }
}
