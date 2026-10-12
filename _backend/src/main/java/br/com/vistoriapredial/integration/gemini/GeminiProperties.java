package br.com.vistoriapredial.integration.gemini;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "gemini")
public record GeminiProperties(String apiKey, String modelId, int connectTimeoutMs,
                               int readTimeoutMs, int maxAttempts, long retryDelayMs) {
    public GeminiProperties {
        if (apiKey == null || apiKey.isBlank()) {
            throw new IllegalStateException("GEMINI_API_KEY é obrigatória para o provider Gemini.");
        }
        if (modelId == null || !modelId.matches("[a-zA-Z0-9][a-zA-Z0-9._-]{0,100}")) {
            throw new IllegalStateException("GEMINI_MODEL_ID inválido.");
        }
        if (connectTimeoutMs < 1 || connectTimeoutMs > 30000 || readTimeoutMs < 1 || readTimeoutMs > 60000
                || maxAttempts < 1 || maxAttempts > 2 || retryDelayMs < 0 || retryDelayMs > 5000) {
            throw new IllegalStateException("Timeouts ou política de retry Gemini inválidos.");
        }
    }

    @Override
    public String toString() {
        return "GeminiProperties[apiKey=REDACTED, modelId=" + modelId + "]";
    }
}
