package br.com.vistoriapredial.vistoria.application.review;

import java.util.UUID;

public record RevisarAchadoCommand(
        Long imagemId,
        Integer indiceAchado,
        DecisaoRevisao decisao,
        String contexto,
        String tipoCorrigido,
        UUID complementoId
) {
    public RevisarAchadoCommand(
            Long imagemId,
            Integer indiceAchado,
            DecisaoRevisao decisao,
            String contexto,
            String tipoCorrigido) {
        this(imagemId, indiceAchado, decisao, contexto, tipoCorrigido, null);
    }
}
