package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoria;
import br.com.vistoriapredial.vistoria.application.analysis.ConsolidadorAchados.Apontamento;
import br.com.vistoriapredial.vistoria.application.analysis.ConsolidadorAchados.MembroApontamento;
import br.com.vistoriapredial.vistoria.domain.ElementoInspecao;
import br.com.vistoriapredial.vistoria.domain.TipoDefeito;

import java.util.List;

public record ApontamentoResponseDto(
        String id,
        Long ambienteId,
        String ambienteNome,
        ElementoInspecao elemento,
        TipoDefeito defeito,
        String titulo,
        AnaliseVistoria.GravidadeAchado gravidade,
        AnaliseVistoria.ConfiancaAchado confianca,
        MembroApontamento representante,
        List<MembroApontamento> membros,
        List<Long> fotos,
        boolean respondido,
        String decisao
) {
    public static ApontamentoResponseDto from(Apontamento ap) {
        return new ApontamentoResponseDto(
                ap.id(),
                ap.ambienteId(),
                ap.ambienteNome(),
                ap.elemento(),
                ap.defeito(),
                ap.titulo(),
                ap.gravidade(),
                ap.confianca(),
                ap.representante(),
                ap.membros(),
                ap.fotos(),
                ap.respondido(),
                ap.decisao()
        );
    }
}
