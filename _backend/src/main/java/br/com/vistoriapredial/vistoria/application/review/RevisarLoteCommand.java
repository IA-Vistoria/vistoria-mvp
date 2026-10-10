package br.com.vistoriapredial.vistoria.application.review;

import java.util.List;

public record RevisarLoteCommand(
        List<MembroCommand> membros,
        DecisaoRevisao decisao,
        String contexto,
        String tipoCorrigido
) {
    public record MembroCommand(
            Long imagemId,
            Integer indiceAchado
    ) {}
}
