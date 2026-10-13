package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.vistoria.domain.ImagemVistoria;
import br.com.vistoriapredial.vistoria.domain.CategoriaEvidencia;
import br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem;

import com.fasterxml.jackson.databind.annotation.JsonSerialize;

import java.time.LocalDateTime;

public record ImagemVistoriaResponseDto(
        Long id,
        Long ambienteId,
        String ambienteNome,
        CategoriaEvidencia categoria,
        String protocoloItem,
        String elementoAlvo,
        @JsonSerialize(using = DataUtcSerializer.class) LocalDateTime dataUpload,
        String conteudoUrl,
        StatusAnaliseImagem statusAnalise
) {
    public static ImagemVistoriaResponseDto from(Long vistoriaId, ImagemVistoria imagem) {
        return new ImagemVistoriaResponseDto(
                imagem.getId(),
                imagem.getAmbiente() == null ? null : imagem.getAmbiente().getId(),
                imagem.getAmbiente() == null ? null : imagem.getAmbiente().getNome(),
                imagem.getCategoria(),
                imagem.getProtocoloItem(),
                imagem.getElementoAlvo() == null ? null : imagem.getElementoAlvo().name(),
                imagem.getDataUpload(),
                "/api/vistorias/" + vistoriaId + "/imagens/" + imagem.getId() + "/conteudo",
                imagem.getStatusAnalise()
        );
    }
}
