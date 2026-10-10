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

    @Test
    void deveExporRecuperacaoSenhaDisponivelEEmailSuporte() {
        br.com.vistoriapredial.usuario.application.PasswordMailSender availableSender =
                new br.com.vistoriapredial.usuario.application.PasswordMailSender() {
                    @Override public void send(String email, String link) {}
                    @Override public boolean isAvailable() { return true; }
                };
        ConfigController controller = new ConfigController(false, "", availableSender, "suporte@vistoria.test");

        assertThat(controller.config().recuperacaoSenhaDisponivel()).isTrue();
        assertThat(controller.config().emailSuporte()).isEqualTo("suporte@vistoria.test");
    }

    @Test
    void deveExporRecuperacaoSenhaIndisponivel() {
        br.com.vistoriapredial.usuario.application.PasswordMailSender unavailableSender =
                new br.com.vistoriapredial.usuario.application.PasswordMailSender() {
                    @Override public void send(String email, String link) {}
                    @Override public boolean isAvailable() { return false; }
                };
        ConfigController controller = new ConfigController(false, "", unavailableSender, "");

        assertThat(controller.config().recuperacaoSenhaDisponivel()).isFalse();
        assertThat(controller.config().emailSuporte()).isEmpty();
    }
}
