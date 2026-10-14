package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.vistoria.application.review.DecisaoRevisao;
import br.com.vistoriapredial.vistoria.application.review.RevisarLoteCommand;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

public record RevisarLoteRequestDto(
        @NotEmpty(message = "O lote deve conter membros")
        @Size(min = 1, max = 50, message = "O lote deve conter entre 1 e 50 membros")
        List<@Valid MembroLoteDto> membros,
        @NotNull(message = "A decisão é obrigatória")
        DecisaoRevisao decisao,
        @Size(max = 1000, message = "O contexto deve ter no máximo 1000 caracteres")
        String contexto,
        String tipoCorrigido,
        UUID complementoId
) {
    public RevisarLoteRequestDto(List<@Valid MembroLoteDto> membros, DecisaoRevisao decisao, String contexto, String tipoCorrigido) {
        this(membros, decisao, contexto, tipoCorrigido, null);
    }

    public record MembroLoteDto(
            @NotNull(message = "A evidência é obrigatória")
            @Positive(message = "A evidência deve ser válida")
            Long imagemId,
            @NotNull(message = "O índice do achado é obrigatório")
            @PositiveOrZero(message = "O índice do achado deve ser válido")
            Integer indiceAchado
    ) {
        public RevisarLoteCommand.MembroCommand toCommand() {
            return new RevisarLoteCommand.MembroCommand(imagemId, indiceAchado);
        }
    }

    public RevisarLoteCommand toCommand() {
        List<RevisarLoteCommand.MembroCommand> membrosCommand = membros == null
                ? List.of()
                : membros.stream().map(MembroLoteDto::toCommand).toList();
        return new RevisarLoteCommand(membrosCommand, decisao, contexto, tipoCorrigido, complementoId);
    }
}
