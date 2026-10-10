package br.com.vistoriapredial.vistoria.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.OffsetDateTime;

public record AlterarDadosVistoriaRequestDto(
        @NotNull(message = "A versão da vistoria é obrigatória")
        Long version,

        @NotBlank(message = "O endereço do imóvel é obrigatório")
        @Size(max = 255, message = "O endereço do imóvel deve ter no máximo 255 caracteres")
        String endereco,

        OffsetDateTime dataVistoria
) {
    public AlterarDadosVistoriaRequestDto(Long version, String endereco) {
        this(version, endereco, null);
    }
}
