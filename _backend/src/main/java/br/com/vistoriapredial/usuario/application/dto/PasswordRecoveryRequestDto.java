package br.com.vistoriapredial.usuario.application.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record PasswordRecoveryRequestDto(@NotBlank @Email String email) {
    public PasswordRecoveryRequestDto {
        email = email == null ? null : email.strip();
    }
}
