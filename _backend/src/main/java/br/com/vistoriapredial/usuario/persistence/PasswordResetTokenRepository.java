package br.com.vistoriapredial.usuario.persistence;
import br.com.vistoriapredial.usuario.domain.PasswordResetToken;
import org.springframework.data.jpa.repository.*;
import java.util.Optional;
public interface PasswordResetTokenRepository extends JpaRepository<PasswordResetToken,Long> {
 Optional<PasswordResetToken> findByTokenHash(String tokenHash);
 @Modifying
 @Query("update PasswordResetToken t set t.usedAt = :usedAt where t.tokenHash = :tokenHash and t.usedAt is null and t.expiresAt > :usedAt")
 int consumirAtomicamente(String tokenHash, java.time.LocalDateTime usedAt);

 @Modifying
 @Query("delete from PasswordResetToken t where t.usuario.id = :usuarioId")
 int deleteByUsuarioId(Long usuarioId);
}
