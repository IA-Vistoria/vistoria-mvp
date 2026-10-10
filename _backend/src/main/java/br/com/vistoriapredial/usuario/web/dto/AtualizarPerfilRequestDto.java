package br.com.vistoriapredial.usuario.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AtualizarPerfilRequestDto(
        @NotBlank(message = "Nome é obrigatório")
        @Size(min = 2, max = 150, message = "Nome deve ter entre 2 e 150 caracteres")
        String nome
) {
    public AtualizarPerfilRequestDto {
        if (nome != null) {
            nome = nome.trim();
        }
    }
}
