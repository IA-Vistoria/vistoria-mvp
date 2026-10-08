package br.com.vistoriapredial.config.security;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.web.util.matcher.IpAddressMatcher;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.List;

@Component
public class ClientIpResolver {
    private final List<IpAddressMatcher> trustedProxyMatchers;

    public ClientIpResolver(
            @org.springframework.beans.factory.annotation.Value("${app.password-recovery.trusted-proxy-cidrs:}")
            String trustedProxyCidrs) {
        trustedProxyMatchers = Arrays.stream(trustedProxyCidrs.split(","))
                .map(String::trim)
                .filter(value -> !value.isBlank())
                .map(IpAddressMatcher::new)
                .toList();
    }

    public String resolve(HttpServletRequest request) {
        String remoteAddress = request.getRemoteAddr();
        if (!isTrustedProxy(remoteAddress)) {
            return remoteAddress;
        }

        String forwardedFor = request.getHeader("X-Forwarded-For");
        if (forwardedFor == null || forwardedFor.isBlank()) {
            return remoteAddress;
        }

        String[] chain = forwardedFor.split(",");
        for (int index = chain.length - 1; index >= 0; index--) {
            String candidate = chain[index].trim();
            if (!candidate.isBlank() && !isTrustedProxy(candidate)) {
                return candidate;
            }
        }
        return remoteAddress;
    }

    private boolean isTrustedProxy(String address) {
        return trustedProxyMatchers.stream().anyMatch(matcher -> matcher.matches(address));
    }
}
