package br.com.vistoriapredial.config;

import br.com.vistoriapredial.usuario.application.PasswordMailSender;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Configuração pública e não-sensível que o frontend precisa antes do
 * login: se o modo demo (botão "Entrar como demo") deve aparecer e o
 * client-id do Google pro botão "Sign in with Google" (vazio quando o
 * provider não está configurado nesse ambiente — o front simplesmente
 * não mostra o botão).
 */
@RestController
public class ConfigController {

    private final boolean demoMode;
    private final String googleClientId;
    private final PasswordMailSender passwordMailSender;
    private final String emailSuporte;

    @org.springframework.beans.factory.annotation.Autowired
    public ConfigController(
            @Value("${app.demo.mode:false}") boolean demoMode,
            @Value("${google.oauth.client-id:}") String googleClientId,
            @org.springframework.beans.factory.annotation.Autowired(required = false) PasswordMailSender passwordMailSender,
            @Value("${app.suporte.email:}") String emailSuporte) {
        this.demoMode = demoMode;
        this.googleClientId = googleClientId;
        this.passwordMailSender = passwordMailSender;
        this.emailSuporte = emailSuporte != null ? emailSuporte : "";
    }

    public ConfigController(boolean demoMode, String googleClientId) {
        this(demoMode, googleClientId, (email, link) -> {}, "");
    }

    @GetMapping("/api/config")
    public PublicConfigDto config() {
        return new PublicConfigDto(
                demoMode,
                googleClientId,
                passwordMailSender != null && passwordMailSender.isAvailable(),
                emailSuporte
        );
    }

    public record PublicConfigDto(
            boolean demoMode,
            String googleClientId,
            boolean recuperacaoSenhaDisponivel,
            String emailSuporte) {
    }
}
