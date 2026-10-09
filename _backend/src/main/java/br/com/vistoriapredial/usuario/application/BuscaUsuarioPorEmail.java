package br.com.vistoriapredial.usuario.application;

import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Locale;
import java.util.Optional;

/**
 * Contas antigas podem ter e-mail com maiúsculas. A correspondência exata vence; sem ela, só um
 * equivalente único identifica a conta, para nunca escolher entre duas contas antigas.
 */
@Service
public class BuscaUsuarioPorEmail {
    private final UsuarioRepository repository;

    public BuscaUsuarioPorEmail(UsuarioRepository repository) {
        this.repository = repository;
    }

    public Optional<Usuario> buscar(String emailDigitado) {
        String email = emailDigitado.strip();
        Optional<Usuario> exato = repository.findByEmail(email);
        if (exato.isPresent()) return exato;
        List<Usuario> equivalentes = equivalentes(email);
        return equivalentes.size() == 1 ? Optional.of(equivalentes.get(0)) : Optional.empty();
    }

    public List<Usuario> equivalentes(String email) {
        return repository.findByEmailIgnoreCase(email.strip());
    }

    public static String normalizar(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }
}
