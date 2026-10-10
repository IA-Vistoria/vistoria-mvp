package br.com.vistoriapredial.vistoria.domain;

import java.util.List;
import java.util.Map;

import static java.util.Map.entry;

/**
 * Catálogo canônico de elementos de inspeção recomendados para conferência na
 * entrega de chaves, organizado por tipo de ambiente (F1-4).
 */
public enum ElementoInspecao {
    BOX_VEDACAO,
    RALO_CAIMENTO,
    REJUNTE_REVESTIMENTO,
    LOUCAS_METAIS,
    BANCADA_CUBA,
    TETO_FORRO,
    PORTA,
    PONTOS_AGUA_GAS,
    TOMADAS_INTERRUPTORES,
    PISO_RODAPE,
    JANELA_ESQUADRIA,
    TANQUE,
    PAREDES,
    GUARDA_CORPO,
    QUADRO_ELETRICO,
    INTERFONE,
    PORTAO;

    private static final Map<TipoAmbiente, List<ElementoInspecao>> CATALOGO = Map.ofEntries(
            entry(TipoAmbiente.BANHEIRO, List.of(
                    BOX_VEDACAO, RALO_CAIMENTO, REJUNTE_REVESTIMENTO, LOUCAS_METAIS,
                    BANCADA_CUBA, TETO_FORRO, PORTA)),
            entry(TipoAmbiente.COZINHA, List.of(
                    BANCADA_CUBA, REJUNTE_REVESTIMENTO, PONTOS_AGUA_GAS, TOMADAS_INTERRUPTORES,
                    PISO_RODAPE, TETO_FORRO, JANELA_ESQUADRIA)),
            entry(TipoAmbiente.AREA_SERVICO, List.of(
                    TANQUE, PONTOS_AGUA_GAS, RALO_CAIMENTO, REJUNTE_REVESTIMENTO,
                    TOMADAS_INTERRUPTORES, JANELA_ESQUADRIA)),
            entry(TipoAmbiente.SALA, List.of(
                    PAREDES, TETO_FORRO, PISO_RODAPE, JANELA_ESQUADRIA,
                    PORTA, TOMADAS_INTERRUPTORES)),
            entry(TipoAmbiente.QUARTO, List.of(
                    PAREDES, TETO_FORRO, PISO_RODAPE, JANELA_ESQUADRIA,
                    PORTA, TOMADAS_INTERRUPTORES)),
            entry(TipoAmbiente.ESCRITORIO, List.of(
                    PAREDES, TETO_FORRO, PISO_RODAPE, JANELA_ESQUADRIA,
                    PORTA, TOMADAS_INTERRUPTORES)),
            entry(TipoAmbiente.VARANDA, List.of(
                    GUARDA_CORPO, PISO_RODAPE, RALO_CAIMENTO, JANELA_ESQUADRIA,
                    TETO_FORRO, TOMADAS_INTERRUPTORES)),
            entry(TipoAmbiente.ENTRADA, List.of(
                    PORTA, PISO_RODAPE, PAREDES, TETO_FORRO,
                    QUADRO_ELETRICO, INTERFONE)),
            entry(TipoAmbiente.GARAGEM, List.of(
                    PISO_RODAPE, PAREDES, TETO_FORRO, PORTAO)),
            entry(TipoAmbiente.AREA_EXTERNA, List.of(
                    PAREDES, PISO_RODAPE, RALO_CAIMENTO, PORTAO)),
            entry(TipoAmbiente.OUTRO, List.of(
                    PAREDES, TETO_FORRO, PISO_RODAPE, JANELA_ESQUADRIA, PORTA))
    );

    /**
     * Retorna a lista de elementos recomendados para o tipo de ambiente informado.
     * Se o tipo for nulo ou desconhecido, utiliza o catálogo do tipo OUTRO.
     */
    public static List<ElementoInspecao> elementosPara(TipoAmbiente tipo) {
        if (tipo == null) {
            return CATALOGO.get(TipoAmbiente.OUTRO);
        }
        return CATALOGO.getOrDefault(tipo, CATALOGO.get(TipoAmbiente.OUTRO));
    }
}
