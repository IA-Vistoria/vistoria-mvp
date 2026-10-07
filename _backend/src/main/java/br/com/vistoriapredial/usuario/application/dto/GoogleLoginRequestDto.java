package br.com.vistoriapredial.usuario.application.dto;

import jakarta.validation.constraints.NotBlank;

/**
 * id_token emitido pelo Google Identity Services no front-end
 * (botão "Sign in with Google"), ainda não verificado nesta borda.
 */
public record GoogleLoginRequestDto(
        @NotBlank(message = "O idToken é obrigatório")
        String idToken
) {
}
