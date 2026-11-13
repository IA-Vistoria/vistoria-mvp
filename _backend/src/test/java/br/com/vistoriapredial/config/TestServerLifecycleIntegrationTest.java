package br.com.vistoriapredial.config;

import br.com.vistoriapredial.VistoriaPredialApplication;
import org.apache.coyote.AbstractProtocol;
import org.junit.jupiter.api.Test;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.boot.web.embedded.tomcat.TomcatWebServer;
import org.springframework.boot.web.servlet.context.ServletWebServerApplicationContext;
import org.springframework.http.HttpStatus;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assertions.assertTimeout;

class TestServerLifecycleIntegrationTest {

    @Test
    void usaPortaEntreguePelaPlataformaQuandoServerPortNaoFoiConfigurada() {
        String previousPort = System.getProperty("PORT");
        System.setProperty("PORT", "0");
        try {
            try (var context = (ServletWebServerApplicationContext) new SpringApplicationBuilder(VistoriaPredialApplication.class)
                    .properties("server.port=${PORT:8080}")
                    .registerShutdownHook(false)
                    .run("--spring.datasource.url=jdbc:h2:mem:server-platform-port;MODE=Oracle;DB_CLOSE_DELAY=-1")) {
                assertThat(context.getWebServer().getPort()).isNotEqualTo(8080);
            }
        } finally {
            if (previousPort == null) System.clearProperty("PORT");
            else System.setProperty("PORT", previousPort);
        }
    }

    @Test
    void servidorDeTesteRespondeEmLoopbackEEncerraSemEsperaDoAcceptor() {
        // O teste possui o contexto: não fecha um contexto compartilhado pelo cache Spring.
        try (var context = (ServletWebServerApplicationContext) new SpringApplicationBuilder(VistoriaPredialApplication.class)
                .registerShutdownHook(false)
                .run("--server.port=0", "--spring.datasource.url=jdbc:h2:mem:server-lifecycle;MODE=Oracle;DB_CLOSE_DELAY=-1")) {
            TomcatWebServer server = (TomcatWebServer) context.getWebServer();
            int port = server.getPort();
            assertThat(new TestRestTemplate().getForEntity("http://127.0.0.1:" + port + "/api/config", String.class).getStatusCode())
                    .isEqualTo(HttpStatus.OK);
            var address = ((AbstractProtocol<?>) server.getTomcat().getConnector().getProtocolHandler()).getAddress();

            // Não interrompe close: mesmo no RED a limpeza termina antes da assertion.
            assertTimeout(Duration.ofSeconds(3), context::close);
            assertThat(address).isNotNull();
            assertThat(address.isLoopbackAddress()).isTrue();
            assertThatThrownBy(() -> {
                try (Socket socket = new Socket()) {
                    socket.connect(new InetSocketAddress("127.0.0.1", port), 1000);
                }
            }).isInstanceOf(IOException.class);
        }
    }
}
