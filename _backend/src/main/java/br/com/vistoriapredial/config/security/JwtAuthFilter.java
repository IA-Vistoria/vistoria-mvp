package br.com.vistoriapredial.config.security;

import br.com.vistoriapredial.config.demo.DemoDataSeeder;
import org.springframework.beans.factory.annotation.Value;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Collections;

@Component
public class JwtAuthFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final ObjectProvider<UsuarioRepository> usuarios;
    private final boolean demoModeEnabled;

    public JwtAuthFilter(JwtService jwtService, ObjectProvider<UsuarioRepository> usuarios,
                         @Value("${app.demo.mode:false}") boolean demoModeEnabled) {
        this.jwtService = jwtService; this.usuarios = usuarios;
        this.demoModeEnabled = demoModeEnabled;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain) throws ServletException, IOException {
        final String authHeader = request.getHeader("Authorization");
        final String jwt;
        final String userEmail;

        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        jwt = authHeader.substring(7);
        try {
            userEmail = jwtService.extractUsername(jwt);

            if (userEmail != null
                    && (demoModeEnabled || !DemoDataSeeder.DEMO_EMAIL.equalsIgnoreCase(userEmail.trim()))
                    && SecurityContextHolder.getContext().getAuthentication() == null) {
                String role = jwtService.extractClaim(jwt, claims -> claims.get("role", String.class));
                
                Long userId = jwtService.extractClaim(jwt, claims -> claims.get("userId", Long.class));
                Long authVersion = jwtService.extractClaim(jwt, claims -> claims.get("authVersion", Long.class));
                if (authVersion == null) authVersion = 0L;
                final Long tokenAuthVersion = authVersion;
                UsuarioRepository repository = usuarios.getIfAvailable();
                boolean accountMatches = repository == null || repository.findById(userId)
                        .map(u -> u.getEmail().equals(userEmail)
                                && u.getAuthVersion().equals(tokenAuthVersion)).orElse(false);
                if (jwtService.isTokenValid(jwt, userEmail) && accountMatches) {
                    UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                            userEmail,
                            null,
                            Collections.singletonList(new SimpleGrantedAuthority(role))
                    );
                    authToken.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(authToken);
                }
            }
        } catch (Exception e) {
            // Se o token for inválido, vencido, etc., apenas ignora
        }

        filterChain.doFilter(request, response);
    }
}
