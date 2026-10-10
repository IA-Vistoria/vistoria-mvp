package br.com.vistoriapredial.vistoria.web;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@Import(FormalizacaoTimestampIntegrationTest.NanosecondClock.class)
class FormalizacaoTimestampIntegrationTest extends RelatorioIntegrationSupport {
    @Test
    void respostaInicialERepetidaUsamOMesmoInstantePersistido() throws Exception {
        var owner = user();
        long id = analyzed(owner).get("id").longValue();
        reviewAll(owner, id);

        var first = json(command(owner, id, "relatorio").andExpect(status().isOk()));
        var persisted = inspections.findById(id).orElseThrow();
        var repeated = json(command(owner, id, "relatorio").andExpect(status().isOk()));

        // A API publica o instante em UTC com "Z"; ele tem de ser o mesmo gravado.
        assertThat(Instant.parse(first.get("dataConclusao").textValue()))
                .isEqualTo(persisted.getDataConclusao().toInstant(ZoneOffset.UTC));
        assertThat(repeated).isEqualTo(first);
        assertThat(inspections.findById(id).orElseThrow().getVersion()).isEqualTo(persisted.getVersion());
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class NanosecondClock {
        @Bean
        @Primary
        Clock nanosecondClock() {
            return Clock.fixed(Instant.parse("2026-10-08T09:00:00.402197901Z"), ZoneOffset.UTC);
        }
    }
}
