package br.com.vistoriapredial.usuario.web.dto;

public record ExcluirContaRequestDto(
        String confirmacao,
        String senhaAtual
) {
}
