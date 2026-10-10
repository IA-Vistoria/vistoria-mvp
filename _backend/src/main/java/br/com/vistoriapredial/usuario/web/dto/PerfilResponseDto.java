package br.com.vistoriapredial.usuario.web.dto;

import br.com.vistoriapredial.usuario.domain.AuthProviderEnum;
import br.com.vistoriapredial.vistoria.web.DataUtcSerializer;
import com.fasterxml.jackson.databind.annotation.JsonSerialize;

import java.time.LocalDateTime;

public record PerfilResponseDto(
        Long id,
        String nome,
        String email,
        AuthProviderEnum provedorLogin,
        @JsonSerialize(using = DataUtcSerializer.class) LocalDateTime criadoEm
) {
}
