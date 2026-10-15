package br.com.vistoriapredial.vistoria.application.review;

import java.util.List;
import java.util.UUID;

public record RevisarLoteCommand(
        List<MembroCommand> membros,
        DecisaoRevisao decisao,
        String contexto,
        String tipoCorrigido,
        UUID complementoId
) {
    public RevisarLoteCommand(
            List<MembroCommand> membros,
            DecisaoRevisao decisao,
            String contexto,
            String tipoCorrigido) {
        this(membros, decisao, contexto, tipoCorrigido, null);
    }

    public record MembroCommand(
            Long imagemId,
            Integer indiceAchado
    ) {}
}
