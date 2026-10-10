package br.com.vistoriapredial.usuario.persistence;

import br.com.vistoriapredial.usuario.domain.Usuario;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UsuarioRepository extends JpaRepository<Usuario, Long> {
    Optional<Usuario> findByEmail(String email);
    List<Usuario> findByEmailIgnoreCase(String email);
    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query("update Usuario u set u.authVersion = u.authVersion + 1, u.senha = :senha where u.id = :id and u.authVersion = :versao")
    int resetarSenhaAtomicamente(Long id, String senha, Long versao);
}
