package br.com.vistoriapredial.vistoria.application.command;

import br.com.vistoriapredial.vistoria.domain.TipoImovel;

import java.time.LocalDateTime;
import java.util.List;

public record CriarVistoriaCommand(
        String endereco,
        TipoImovel tipoImovel,
        List<AmbienteRoteiroCommand> ambientes,
        LocalDateTime dataVistoria
) {
    public CriarVistoriaCommand(String endereco, TipoImovel tipoImovel, List<AmbienteRoteiroCommand> ambientes) {
        this(endereco, tipoImovel, ambientes, null);
    }
}
