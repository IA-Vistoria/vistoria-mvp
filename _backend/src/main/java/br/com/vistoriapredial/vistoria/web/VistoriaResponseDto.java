package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoria;
import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import br.com.vistoriapredial.vistoria.domain.TipoImovel;
import br.com.vistoriapredial.vistoria.application.review.RevisaoAchado;

import com.fasterxml.jackson.databind.annotation.JsonSerialize;

import java.time.LocalDateTime;
import java.util.List;

public record VistoriaResponseDto(
        Long id,
        Long version,
        Long clienteId,
        VistoriaStatus status,
        String endereco,
        TipoImovel tipoImovel,
        List<AmbienteVistoriaResponseDto> ambientes,
        @JsonSerialize(using = DataUtcSerializer.class) LocalDateTime dataCriacao,
        @JsonSerialize(using = DataUtcSerializer.class) LocalDateTime dataConclusao,
        List<ImagemVistoriaResponseDto> imagens,
        AnaliseVistoria analiseIa,
        List<RevisaoAchado> manifestacoes,
        String relatorioCodigoVerificacao,
        List<ApontamentoResponseDto> apontamentos,
        List<LimpezaPendenteResponseDto> limpezaPendente,
        @JsonSerialize(using = DataUtcSerializer.class) LocalDateTime dataVistoria
) {
    public VistoriaResponseDto(
            Long id,
            Long version,
            Long clienteId,
            VistoriaStatus status,
            String endereco,
            TipoImovel tipoImovel,
            List<AmbienteVistoriaResponseDto> ambientes,
            LocalDateTime dataCriacao,
            LocalDateTime dataConclusao,
            List<ImagemVistoriaResponseDto> imagens,
            AnaliseVistoria analiseIa,
            List<RevisaoAchado> manifestacoes
    ) {
        this(id, version, clienteId, status, endereco, tipoImovel, ambientes, dataCriacao, dataConclusao, imagens, analiseIa, manifestacoes, null, List.of(), List.of(), null);
    }

    public VistoriaResponseDto(
            Long id,
            Long version,
            Long clienteId,
            VistoriaStatus status,
            String endereco,
            TipoImovel tipoImovel,
            List<AmbienteVistoriaResponseDto> ambientes,
            LocalDateTime dataCriacao,
            LocalDateTime dataConclusao,
            List<ImagemVistoriaResponseDto> imagens,
            AnaliseVistoria analiseIa,
            List<RevisaoAchado> manifestacoes,
            String relatorioCodigoVerificacao
    ) {
        this(id, version, clienteId, status, endereco, tipoImovel, ambientes, dataCriacao, dataConclusao, imagens, analiseIa, manifestacoes, relatorioCodigoVerificacao, List.of(), List.of(), null);
    }
}
