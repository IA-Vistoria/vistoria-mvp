package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.vistoria.application.command.CriarVistoriaCommand;
import br.com.vistoriapredial.vistoria.domain.TipoImovel;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;

public record CriarVistoriaRequestDto(
        @NotBlank(message = "O endereço não pode estar vazio")
        @Size(max = 255, message = "O endereço deve ter no máximo 255 caracteres")
        String endereco,

        @NotNull(message = "O tipo do imóvel é obrigatório")
        TipoImovel tipoImovel,

        @NotNull(message = "Os ambientes são obrigatórios")
        @Size(min = 1, max = 30, message = "O roteiro deve possuir entre 1 e 30 ambientes")
        List<@NotNull(message = "O ambiente não pode estar vazio") @Valid AmbienteRoteiroRequestDto> ambientes,

        OffsetDateTime dataVistoria
) {
    public CriarVistoriaRequestDto(
            String endereco,
            TipoImovel tipoImovel,
            List<AmbienteRoteiroRequestDto> ambientes) {
        this(endereco, tipoImovel, ambientes, null);
    }

    public CriarVistoriaCommand toCommand() {
        LocalDateTime dataVistoriaUtc = dataVistoria != null
                ? dataVistoria.withOffsetSameInstant(ZoneOffset.UTC).toLocalDateTime()
                : null;
        return new CriarVistoriaCommand(
                endereco,
                tipoImovel,
                ambientes.stream().map(AmbienteRoteiroRequestDto::toCommand).toList(),
                dataVistoriaUtc);
    }
}
