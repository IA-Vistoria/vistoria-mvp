package br.com.vistoriapredial.usuario.web;

import br.com.vistoriapredial.usuario.application.PasswordRecoveryService;
import br.com.vistoriapredial.usuario.application.dto.PasswordRecoveryRequestDto;
import br.com.vistoriapredial.usuario.application.dto.PasswordResetRequestDto;
import br.com.vistoriapredial.config.security.ClientIpResolver;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class PasswordRecoveryController {
    private final PasswordRecoveryService service;
    private final ClientIpResolver clientIpResolver;

    public PasswordRecoveryController(PasswordRecoveryService service, ClientIpResolver clientIpResolver) {
        this.service = service;
        this.clientIpResolver = clientIpResolver;
    }

    @PostMapping("/password-recovery-requests")
    public ResponseEntity<Void> request(
            @Valid @RequestBody PasswordRecoveryRequestDto recovery,
            HttpServletRequest request) {
        service.request(recovery.email(), clientIpResolver.resolve(request));
        return ResponseEntity.accepted().build();
    }

    @PostMapping("/password-resets")
    public ResponseEntity<Void> reset(@Valid @RequestBody PasswordResetRequestDto recovery) {
        service.reset(recovery.token(), recovery.senha());
        return ResponseEntity.noContent().build();
    }
}
