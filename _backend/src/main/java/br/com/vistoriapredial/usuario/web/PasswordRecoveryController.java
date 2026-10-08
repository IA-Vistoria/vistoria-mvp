package br.com.vistoriapredial.usuario.web;
import br.com.vistoriapredial.usuario.application.PasswordRecoveryService; import br.com.vistoriapredial.usuario.application.dto.*; import jakarta.validation.Valid; import org.springframework.http.*; import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/auth") public class PasswordRecoveryController { private final PasswordRecoveryService service; public PasswordRecoveryController(PasswordRecoveryService s){service=s;}
 @PostMapping("/password-recovery-requests") public ResponseEntity<Void> request(@Valid @RequestBody PasswordRecoveryRequestDto r, jakarta.servlet.http.HttpServletRequest request){service.request(r.email(),request.getRemoteAddr());return ResponseEntity.accepted().build();}
 @PostMapping("/password-resets") public ResponseEntity<Void> reset(@Valid @RequestBody PasswordResetRequestDto r){service.reset(r.token(),r.senha());return ResponseEntity.noContent().build();}}
