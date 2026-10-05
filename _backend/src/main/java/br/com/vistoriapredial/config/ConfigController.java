package br.com.vistoriapredial.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Configuração pública e não-sensível que o frontend precisa antes do
 * login — hoje, só se o modo demo (botão "Entrar como demo") deve aparecer.
 */
@RestController
public class ConfigController {

    private final boolean demoMode;

    public ConfigController(@Value("${app.demo.mode:false}") boolean demoMode) {
        this.demoMode = demoMode;
    }

    @GetMapping("/api/config")
    public PublicConfigDto config() {
        return new PublicConfigDto(demoMode);
    }

    public record PublicConfigDto(boolean demoMode) {
    }
}
