package br.com.vistoriapredial.usuario.application;
import br.com.vistoriapredial.usuario.domain.AuthProviderEnum;
import br.com.vistoriapredial.usuario.domain.PasswordResetToken;
import br.com.vistoriapredial.usuario.persistence.PasswordResetTokenRepository;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.security.GeneralSecurityException;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HexFormat;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
@Service public class PasswordRecoveryService {
 private final UsuarioRepository users; private final PasswordResetTokenRepository tokens; private final PasswordEncoder encoder; private final PasswordMailSender mail; private final Clock clock; private final String publicUrl; private final ConcurrentHashMap<String, AtomicInteger> attempts = new ConcurrentHashMap<>();
 @Autowired public PasswordRecoveryService(UsuarioRepository u,PasswordResetTokenRepository t,PasswordEncoder e,PasswordMailSender m,Clock c,@Value("${app.password-recovery.public-url:http://localhost:3000}") String publicUrl){users=u;tokens=t;encoder=e;mail=m;clock=c;this.publicUrl=publicUrl;}
 @Transactional public void request(String email){String normalized=email.trim().toLowerCase();AtomicInteger count=attempts.computeIfAbsent(normalized,k->new AtomicInteger());if(count.incrementAndGet()>5)throw new IllegalArgumentException("Limite de solicitações excedido");users.findByEmail(normalized).filter(u->u.getAuthProvider()==AuthProviderEnum.LOCAL).ifPresent(u->{byte[] raw=new byte[32];new SecureRandom().nextBytes(raw);String token=Base64.getUrlEncoder().withoutPadding().encodeToString(raw);String hash=hash(token);LocalDateTime now=LocalDateTime.now(clock);tokens.save(new PasswordResetToken(u,hash,now.plusMinutes(30),now));mail.send(u.getEmail(),publicUrl.replaceAll("/$","")+"/reset-password#token="+token);});}
 @Transactional public void reset(String token,String senha){if(token==null||senha==null||senha.length()<8)throw new IllegalArgumentException("Token ou senha inválidos"); var t=tokens.findByTokenHash(hash(token)).orElseThrow(()->new IllegalArgumentException("Token inválido"));LocalDateTime now=LocalDateTime.now(clock);if(t.getUsedAt()!=null||!t.getExpiresAt().isAfter(now))throw new IllegalArgumentException("Token inválido");t.consumir(now);tokens.save(t);if(users.resetarSenhaAtomicamente(t.getUsuario().getId(),encoder.encode(senha),t.getUsuario().getAuthVersion())!=1)throw new IllegalArgumentException("Token inválido");}
 private String hash(String value){try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));}catch(GeneralSecurityException e){throw new IllegalStateException(e);}}
}
