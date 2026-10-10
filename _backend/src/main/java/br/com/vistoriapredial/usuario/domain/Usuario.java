package br.com.vistoriapredial.usuario.domain;

import jakarta.persistence.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "tb_usuario")
public class Usuario {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String nome;

    @Column(nullable = false, unique = true)
    private String email;

    // Nula para contas autenticadas via provedor externo (ver authProvider).
    @Column
    private String senha;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private PerfilEnum perfil;

    @Enumerated(EnumType.STRING)
    @Column(name = "auth_provider", nullable = false, length = 20)
    private AuthProviderEnum authProvider;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Version
    @Column(nullable = false)
    private Long version;

    @Column(name = "auth_version", nullable = false)
    private Long authVersion = 0L;

    protected Usuario() {
        // required by JPA
    }

    /**
     * Conta local, autenticada por e-mail e senha.
     */
    public Usuario(String nome, String email, String senha, PerfilEnum perfil) {
        if (nome == null || nome.isBlank()) throw new IllegalArgumentException("Nome não pode ser vazio");
        if (email == null || email.isBlank()) throw new IllegalArgumentException("Email não pode ser vazio");
        if (senha == null || senha.isBlank()) throw new IllegalArgumentException("Senha não pode ser vazia");
        if (perfil == null) throw new IllegalArgumentException("Perfil não pode ser nulo");

        this.nome = nome;
        this.email = email;
        this.senha = senha;
        this.perfil = perfil;
        this.authProvider = AuthProviderEnum.LOCAL;
    }

    /**
     * Conta criada a partir de um login Google já verificado (id_token validado).
     * Sem senha local: só autentica de novo via Google.
     */
    public static Usuario criarViaGoogle(String nome, String email) {
        if (nome == null || nome.isBlank()) throw new IllegalArgumentException("Nome não pode ser vazio");
        if (email == null || email.isBlank()) throw new IllegalArgumentException("Email não pode ser vazio");

        Usuario usuario = new Usuario();
        usuario.nome = nome;
        usuario.email = email;
        usuario.senha = null;
        usuario.perfil = PerfilEnum.ROLE_CLIENTE;
        usuario.authProvider = AuthProviderEnum.GOOGLE;
        return usuario;
    }

    public Long getId() { return id; }
    public String getNome() { return nome; }
    public String getEmail() { return email; }
    public String getSenha() { return senha; }
    public PerfilEnum getPerfil() { return perfil; }
    public AuthProviderEnum getAuthProvider() { return authProvider; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public Long getVersion() { return version; }
    public Long getAuthVersion() { return authVersion; }
    public void resetarSenha(String novaSenha) { this.senha = novaSenha; this.authVersion = this.authVersion + 1; }

    public void renomear(String novoNome) {
        if (novoNome == null) {
            throw new IllegalArgumentException("Nome não pode ser vazio");
        }
        String trimmed = novoNome.trim();
        if (trimmed.length() < 2 || trimmed.length() > 150) {
            throw new IllegalArgumentException("Nome deve ter entre 2 e 150 caracteres");
        }
        this.nome = trimmed;
    }

    /**
     * Conta LOCAL assumida por uma identidade Google verificada com o mesmo e-mail (AD-010). O cadastro com
     * senha não comprova a posse do e-mail; por isso a senha deixa de valer e as sessões emitidas antes são
     * revogadas, e um cadastro antecipado feito por outra pessoa perde o acesso.
     */
    public void vincularGoogle() {
        this.senha = null;
        this.authProvider = AuthProviderEnum.GOOGLE;
        this.authVersion = this.authVersion + 1;
    }
}
