package br.com.vistoriapredial.usuario.application;

import br.com.vistoriapredial.usuario.domain.AuthProviderEnum;
import br.com.vistoriapredial.usuario.domain.PasswordResetToken;
import br.com.vistoriapredial.usuario.persistence.PasswordResetTokenRepository;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HexFormat;

/** Processa a conta somente no worker, com transações curtas e SMTP fora do banco. */
@Service
public class PasswordRecoveryDelivery {
    private static final Logger LOG = LoggerFactory.getLogger(PasswordRecoveryDelivery.class);
    private final UsuarioRepository users;
    private final PasswordResetTokenRepository tokens;
    private final PasswordMailSender mail;
    private final Clock clock;
    private final String publicUrl;
    private final TransactionTemplate transactions;
    private final SecureRandom random = new SecureRandom();

    public PasswordRecoveryDelivery(UsuarioRepository users, PasswordResetTokenRepository tokens,
            PasswordMailSender mail, Clock clock, TransactionTemplate transactions,
            @Value("${app.password-recovery.public-url:http://localhost:3000}") String publicUrl) {
        this.users = users;
        this.tokens = tokens;
        this.mail = mail;
        this.clock = clock;
        this.transactions = transactions;
        this.publicUrl = publicUrl;
    }

    public void deliver(String email) {
        Delivery delivery = transactions.execute(status -> users.findByEmail(email)
                .filter(user -> user.getAuthProvider() == AuthProviderEnum.LOCAL)
                .map(user -> {
                    byte[] raw = new byte[32];
                    random.nextBytes(raw);
                    String token = Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
                    String hash = hash(token);
                    LocalDateTime now = LocalDateTime.now(clock);
                    tokens.save(new PasswordResetToken(user, hash, now.plusMinutes(30), now));
                    String link = publicUrl.replaceAll("/$", "") + "/reset-password#token=" + token;
                    return new Delivery(user.getEmail(), hash, link);
                }).orElse(null));
        if (delivery == null) return;
        try {
            mail.send(delivery.email(), delivery.link());
        } catch (RuntimeException failure) {
            transactions.executeWithoutResult(status -> tokens.consumirAtomicamente(
                    delivery.hash(), LocalDateTime.now(clock)));
            LOG.warn("Falha na entrega do e-mail de recuperação; token invalidado");
        }
    }

    private String hash(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException failure) {
            throw new IllegalStateException("SHA-256 indisponível", failure);
        }
    }

    private record Delivery(String email, String hash, String link) { }
}
