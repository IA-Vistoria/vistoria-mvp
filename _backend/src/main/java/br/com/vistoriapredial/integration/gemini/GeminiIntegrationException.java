package br.com.vistoriapredial.integration.gemini;

/** Não retém payload, cabeçalhos ou causa HTTP potencialmente sensível. */
public class GeminiIntegrationException extends RuntimeException {
    private final String category;
    public GeminiIntegrationException(String category) {
        super("Falha na análise Gemini: " + category + ".");
        this.category = category;
    }
    public String category() { return category; }
}
