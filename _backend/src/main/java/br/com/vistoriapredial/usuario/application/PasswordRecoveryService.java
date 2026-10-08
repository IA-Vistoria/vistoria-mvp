package br.com.vistoriapredial.usuario.application;

import br.com.vistoriapredial.usuario.domain.AuthProviderEnum;
import br.com.vistoriapredial.usuario.domain.PasswordResetToken;
import br.com.vistoriapredial.usuario.persistence.PasswordResetTokenRepository;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import br.com.vistoriapredial.usuario.application.exception.PasswordRecoveryUnavailableException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HexFormat;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class PasswordRecoveryService {
    private static final Logger log = LoggerFactory.getLogger(PasswordRecoveryService.class);
    private static final int MAX_RATE_KEYS = 10_000;

    private final UsuarioRepository users;
    private final PasswordResetTokenRepository tokens;
    private final PasswordEncoder encoder;
    private final PasswordMailSender mail;
    private final Clock clock;
    private final String publicUrl;
    private final int rateLimit;
    private final Duration rateWindow;
    private final ConcurrentHashMap<String, RateWindow> attempts = new ConcurrentHashMap<>();

    @Autowired
    public PasswordRecoveryService(
            UsuarioRepository users,
            PasswordResetTokenRepository tokens,
            PasswordEncoder encoder,
            PasswordMailSender mail,
            Clock clock,
            @Value("${app.password-recovery.public-url:http://localhost:3000}") String publicUrl,
            @Value("${app.password-recovery.rate-limit:5}") int rateLimit,
            @Value("${app.password-recovery.rate-window:PT1H}") Duration rateWindow) {
        this.users = users;
        this.tokens = tokens;
        this.encoder = encoder;
        this.mail = mail;
        this.clock = clock;
        this.publicUrl = publicUrl;
        this.rateLimit = rateLimit;
        this.rateWindow = rateWindow;
    }

    @Transactional
    public void request(String email, String ip) {
        if (!mail.isAvailable()) {
            throw new PasswordRecoveryUnavailableException();
        }

        String normalized = email.trim().toLowerCase();
        if (limited(normalized) || limited("ip:" + ip)) {
            throw new IllegalArgumentException("Limite de solicitações excedido");
        }

        users.findByEmail(normalized)
                .filter(user -> user.getAuthProvider() == AuthProviderEnum.LOCAL)
                .ifPresent(user -> createAndSendToken(user));
    }

    private void createAndSendToken(br.com.vistoriapredial.usuario.domain.Usuario user) {
        byte[] raw = new byte[32];
        new SecureRandom().nextBytes(raw);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
        String hash = hash(token);
        LocalDateTime now = LocalDateTime.now(clock);
        tokens.save(new PasswordResetToken(user, hash, now.plusMinutes(30), now));
        String link = publicUrl.replaceAll("/$", "") + "/reset-password#token=" + token;
        try {
            mail.send(user.getEmail(), link);
        } catch (RuntimeException exception) {
            tokens.consumirAtomicamente(hash, now);
            log.warn("Falha na entrega do e-mail de recuperação; token invalidado");
        }
    }

    @Transactional
    public void reset(String token, String senha) {
        if (token == null || senha == null || senha.length() < 8) {
            throw new IllegalArgumentException("Token ou senha inválidos");
        }

        PasswordResetToken resetToken = tokens.findByTokenHash(hash(token))
                .orElseThrow(() -> new IllegalArgumentException("Token inválido"));
        LocalDateTime now = LocalDateTime.now(clock);
        if (resetToken.getUsedAt() != null || !resetToken.getExpiresAt().isAfter(now)) {
            throw new IllegalArgumentException("Token inválido");
        }

        if (tokens.consumirAtomicamente(resetToken.getTokenHash(), now) != 1) {
            throw new IllegalArgumentException("Token inválido");
        }
        if (users.resetarSenhaAtomicamente(
                resetToken.getUsuario().getId(),
                encoder.encode(senha),
                resetToken.getUsuario().getAuthVersion()) != 1) {
            throw new IllegalArgumentException("Token inválido");
        }
    }

    private boolean limited(String key) {
        Instant now = clock.instant();
        synchronized (attempts) {
            RateWindow current = attempts.get(key);
            if (current == null || Duration.between(current.startedAt(), now).compareTo(rateWindow) >= 0) {
                evictExpiredOrOldest(now);
                attempts.put(key, new RateWindow(now, 1));
                return false;
            }
            if (current.count() >= rateLimit) {
                return true;
            }
            attempts.put(key, new RateWindow(current.startedAt(), current.count() + 1));
            return false;
        }
    }

    private void evictExpiredOrOldest(Instant now) {
        if (attempts.size() < MAX_RATE_KEYS) {
            return;
        }
        attempts.entrySet().removeIf(entry ->
                Duration.between(entry.getValue().startedAt(), now).compareTo(rateWindow) >= 0);
        if (attempts.size() >= MAX_RATE_KEYS) {
            var iterator = attempts.keySet().iterator();
            if (iterator.hasNext()) {
                attempts.remove(iterator.next());
            }
        }
    }

    private String hash(String value) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException("SHA-256 indisponível", exception);
        }
    }

    private record RateWindow(Instant startedAt, int count) { }
}
