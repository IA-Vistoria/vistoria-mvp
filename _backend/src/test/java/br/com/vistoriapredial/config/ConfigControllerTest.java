package br.com.vistoriapredial.config;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ConfigControllerTest {

    @Test
    void deveExporDemoModeAtivo() {
        ConfigController controller = new ConfigController(true, "");

        assertThat(controller.config().demoMode()).isTrue();
    }

    @Test
    void deveExporDemoModeDesativadoPorPadrao() {
        ConfigController controller = new ConfigController(false, "");

        assertThat(controller.config().demoMode()).isFalse();
    }

    @Test
    void deveExporGoogleClientIdQuandoConfigurado() {
        ConfigController controller = new ConfigController(false, "client-id-google.apps.googleusercontent.com");

        assertThat(controller.config().googleClientId()).isEqualTo("client-id-google.apps.googleusercontent.com");
    }

    @Test
    void deveExporGoogleClientIdVazioQuandoNaoConfigurado() {
        ConfigController controller = new ConfigController(false, "");

        assertThat(controller.config().googleClientId()).isEmpty();
    }
}
