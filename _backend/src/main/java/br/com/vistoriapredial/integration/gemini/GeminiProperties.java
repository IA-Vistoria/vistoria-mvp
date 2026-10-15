package br.com.vistoriapredial.integration.gemini;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.ConstructorBinding;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties(prefix = "gemini")
public record GeminiProperties(String apiKey, String modelId, int connectTimeoutMs,
                               int readTimeoutMs, int maxAttempts, long retryDelayMs, @DefaultValue("0.1") double temperature) {
    /** Temperatura baixa: a mesma foto deve render a mesma leitura entre reanálises. */
    public static final double TEMPERATURA_PADRAO = 0.1;
    private static final double TEMPERATURA_MAXIMA = 0.2;

    public GeminiProperties(String apiKey, String modelId, int connectTimeoutMs,
                            int readTimeoutMs, int maxAttempts, long retryDelayMs) {
        this(apiKey, modelId, connectTimeoutMs, readTimeoutMs, maxAttempts, retryDelayMs, TEMPERATURA_PADRAO);
    }

    @ConstructorBinding
    public GeminiProperties {
        if (Double.isNaN(temperature) || temperature < 0 || temperature > TEMPERATURA_MAXIMA) {
            throw new IllegalStateException("GEMINI_TEMPERATURE inválida: use temperatura entre 0 e 0,2 para análise reprodutível.");
        }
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
