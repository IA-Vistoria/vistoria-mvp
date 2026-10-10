package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.vistoria.application.analysis.ConsolidadorAchados.LimpezaPendente;
import br.com.vistoriapredial.vistoria.application.analysis.ConsolidadorAchados.MembroApontamento;
import br.com.vistoriapredial.vistoria.domain.ElementoInspecao;

import java.util.List;

public record LimpezaPendenteResponseDto(
        Long ambienteId,
        String ambienteNome,
        List<ElementoInspecao> elementos,
        List<MembroApontamento> membros
) {
    public static LimpezaPendenteResponseDto from(LimpezaPendente lp) {
        return new LimpezaPendenteResponseDto(
                lp.ambienteId(),
                lp.ambienteNome(),
                lp.elementos(),
                lp.membros()
        );
    }
}
