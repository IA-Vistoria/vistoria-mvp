package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.vistoria.application.analysis.ReferenciaAchado;
import br.com.vistoriapredial.vistoria.domain.ComplementoFotografico;
import br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem;
import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.annotation.JsonSerialize;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Contrato HTTP do complemento fotográfico. Nunca expõe caminho interno de arquivo,
 * snapshot bruto nem credenciais; o resultado da comparação só aparece depois de
 * validado e persistido pelo worker.
 */
public record ComplementoResponseDto(
        UUID id,
        UUID solicitacaoId,
        Long imagemDetalheId,
        Long ambienteId,
        ReferenciaAchado origem,
        StatusAnaliseImagem statusAnalise,
        String resultadoComparacao,
        String correspondencia,
        String qualidade,
        List<Integer> indicesAchadosRelacionados,
        List<String> limitacoes,
        String versaoPrompt,
        String modelo,
        @JsonSerialize(using = DataUtcSerializer.class) LocalDateTime dataCriacao,
        @JsonSerialize(using = DataUtcSerializer.class) LocalDateTime dataConclusao,
        @JsonSerialize(using = DataUtcSerializer.class) LocalDateTime dispensadoEm,
        Long vistoriaVersion,
        VistoriaStatus vistoriaStatus) {

    public static ComplementoResponseDto de(ComplementoFotografico complemento, JsonNode resultado) {
        return de(complemento, resultado, null, null);
    }

    public static ComplementoResponseDto de(
            ComplementoFotografico complemento, JsonNode resultado, Long vistoriaVersion, VistoriaStatus vistoriaStatus) {
        JsonNode r = resultado == null ? com.fasterxml.jackson.databind.node.MissingNode.getInstance() : resultado;
        return new ComplementoResponseDto(
                complemento.getId(),
                complemento.getSolicitacaoId(),
                complemento.getImagemDetalhe().getId(),
                complemento.getAmbiente().getId(),
                new ReferenciaAchado(complemento.getImagemOrigem().getId(), complemento.getIndiceAchado(),
                        complemento.getAnaliseHash()),
                complemento.getStatus(),
                texto(r.path("resultadoComparacao")),
                texto(r.path("correspondencia")),
                texto(r.path("observacaoDetalhe").path("qualidade")),
                inteiros(r.path("indicesAchadosRelacionados")),
                textos(r.path("limitacoes")),
                texto(r.path("versaoPrompt")),
                texto(r.path("modelo")),
                complemento.getDataCriacao(),
                complemento.getDataConclusao(),
                complemento.getDispensadoEm(),
                vistoriaVersion,
                vistoriaStatus);
    }

    private static String texto(JsonNode no) {
        return no.isTextual() ? no.asText() : null;
    }

    private static List<Integer> inteiros(JsonNode no) {
        List<Integer> valores = new ArrayList<>();
        if (no.isArray()) {
            no.forEach(item -> { if (item.isInt()) valores.add(item.intValue()); });
        }
        return valores;
    }

    private static List<String> textos(JsonNode no) {
        List<String> valores = new ArrayList<>();
        if (no.isArray()) {
            no.forEach(item -> { if (item.isTextual()) valores.add(item.asText()); });
        }
        return valores;
    }
}
