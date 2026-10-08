package br.com.vistoriapredial.usuario.persistence;
import br.com.vistoriapredial.usuario.domain.PasswordResetToken;
import org.springframework.data.jpa.repository.*;
import java.util.Optional;
public interface PasswordResetTokenRepository extends JpaRepository<PasswordResetToken,Long> {
 Optional<PasswordResetToken> findByTokenHash(String tokenHash);
}
