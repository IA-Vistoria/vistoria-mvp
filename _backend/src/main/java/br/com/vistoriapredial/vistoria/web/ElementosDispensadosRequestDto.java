package br.com.vistoriapredial.vistoria.web;

import jakarta.validation.constraints.NotNull;

import java.util.List;

public record ElementosDispensadosRequestDto(
        @NotNull(message = "Informe a lista de itens dispensados.") List<String> elementos
) {
    public ElementosDispensadosRequestDto {
        elementos = elementos == null ? null : List.copyOf(elementos);
    }
}
