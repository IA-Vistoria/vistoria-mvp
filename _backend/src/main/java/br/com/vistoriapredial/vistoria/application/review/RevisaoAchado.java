package br.com.vistoriapredial.vistoria.application.review;

import java.time.Instant;
import java.util.UUID;

/**
 * Manifestação da pessoa sobre um achado. {@code complementoId} (opcional) indica a
 * comparação de foto complementar a que a resposta se refere; sem ele vale a regra
 * anterior ao esclarecimento por foto.
 */
public record RevisaoAchado(
        long imagemId,
        int indiceAchado,
        DecisaoRevisao decisao,
        String contexto,
        String tipoCorrigido,
        Instant revisadoEm,
        UUID complementoId
) {
    public RevisaoAchado(
            long imagemId,
            int indiceAchado,
            DecisaoRevisao decisao,
            String contexto,
            String tipoCorrigido,
            Instant revisadoEm) {
        this(imagemId, indiceAchado, decisao, contexto, tipoCorrigido, revisadoEm, null);
    }

    public boolean matches(long imageId, int findingIndex) {
        return imagemId == imageId && indiceAchado == findingIndex;
    }
}
