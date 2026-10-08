package br.com.vistoriapredial.usuario.domain;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import java.time.LocalDateTime;

@Entity
@Table(name = "tb_password_reset_token")
public class PasswordResetToken {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "usuario_id", nullable = false)
    private Usuario usuario;

    @Column(name = "token_hash", nullable = false, unique = true, length = 64)
    private String tokenHash;

    @JdbcTypeCode(SqlTypes.NUMERIC)
    @Column(name = "issued_auth_version", nullable = false, updatable = false, precision = 19, scale = 0)
    private Long issuedAuthVersion;

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;

    @Column(name = "used_at")
    private LocalDateTime usedAt;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    protected PasswordResetToken() {
    }

    public PasswordResetToken(
            Usuario usuario,
            String tokenHash,
            LocalDateTime expiresAt,
            LocalDateTime createdAt) {
        this.usuario = usuario;
        this.issuedAuthVersion = usuario.getAuthVersion();
        this.tokenHash = tokenHash;
        this.expiresAt = expiresAt;
        this.createdAt = createdAt;
    }

    public Usuario getUsuario() {
        return usuario;
    }

    public Long getIssuedAuthVersion() {
        return issuedAuthVersion;
    }

    public String getTokenHash() {
        return tokenHash;
    }

    public LocalDateTime getExpiresAt() {
        return expiresAt;
    }

    public LocalDateTime getUsedAt() {
        return usedAt;
    }

    public void consumir(LocalDateTime agora) {
        usedAt = agora;
    }
}
