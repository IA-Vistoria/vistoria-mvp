package br.com.vistoriapredial.config.security;

import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import static org.assertj.core.api.Assertions.assertThat;

class ClientIpResolverTest {
    @Test
    void ignoraForwardedForEnviadoPorClienteDireto() {
        var request = request("203.0.113.9", "198.51.100.7");

        assertThat(new ClientIpResolver("").resolve(request)).isEqualTo("203.0.113.9");
    }

    @Test
    void usaPrimeiroEnderecoNaoConfiavelDaCadeiaQuandoSaltoImediatoEhConfiavel() {
        var request = request("10.0.0.8", "198.51.100.7, 10.0.0.9");

        assertThat(new ClientIpResolver("10.0.0.0/8").resolve(request)).isEqualTo("198.51.100.7");
    }

    @Test
    void rejeitaCadeiaComSaltoImediatoForaDaListaConfiavel() {
        var request = request("192.0.2.8", "198.51.100.7, 10.0.0.9");

        assertThat(new ClientIpResolver("10.0.0.0/8").resolve(request)).isEqualTo("192.0.2.8");
    }

    private HttpServletRequest request(String remoteAddress, String forwardedFor) {
        var request = new MockHttpServletRequest();
        request.setRemoteAddr(remoteAddress);
        request.addHeader("X-Forwarded-For", forwardedFor);
        return request;
    }
}
