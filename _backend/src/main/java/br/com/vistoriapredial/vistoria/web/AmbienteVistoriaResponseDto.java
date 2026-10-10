package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.vistoria.domain.AmbienteVistoria;
import br.com.vistoriapredial.vistoria.domain.ElementoInspecao;
import br.com.vistoriapredial.vistoria.domain.TipoAmbiente;

import java.util.List;

public record AmbienteVistoriaResponseDto(
        Long id,
        TipoAmbiente tipo,
        String nome,
        int ordem,
        List<String> elementosSugeridos
) {
    /** Construtor sobrecarregado para retrocompatibilidade sem elementos sugeridos explícitos. */
    public AmbienteVistoriaResponseDto(Long id, TipoAmbiente tipo, String nome, int ordem) {
        this(id, tipo, nome, ordem, ElementoInspecao.elementosPara(tipo).stream().map(Enum::name).toList());
    }

    public static AmbienteVistoriaResponseDto from(AmbienteVistoria ambiente) {
        List<String> elementos = ElementoInspecao.elementosPara(ambiente.getTipo())
                .stream()
                .map(Enum::name)
                .toList();
        return new AmbienteVistoriaResponseDto(
                ambiente.getId(),
                ambiente.getTipo(),
                ambiente.getNome(),
                ambiente.getOrdem(),
                elementos);
    }
}
