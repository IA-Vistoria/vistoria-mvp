package br.com.vistoriapredial.vistoria.domain;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import static java.util.Map.entry;

/**
 * Catálogo canônico de elementos de inspeção recomendados para conferência na
 * entrega de chaves, organizado por tipo de ambiente (F1-4) e usado na
 * consolidação de achados (Q2).
 */
public enum ElementoInspecao {
    BOX_VEDACAO("Box e vedação"),
    RALO_CAIMENTO("Ralo e caimento do piso"),
    REJUNTE_REVESTIMENTO("Rejunte e revestimento"),
    LOUCAS_METAIS("Louças e metais"),
    BANCADA_CUBA("Bancada e cuba"),
    TETO_FORRO("Teto"),
    PORTA("Porta"),
    PONTOS_AGUA_GAS("Pontos de água e gás"),
    TOMADAS_INTERRUPTORES("Tomadas e interruptores"),
    PISO_RODAPE("Piso e rodapé"),
    JANELA_ESQUADRIA("Janela"),
    TANQUE("Tanque"),
    PAREDES("Paredes"),
    GUARDA_CORPO("Guarda-corpo"),
    QUADRO_ELETRICO("Quadro elétrico"),
    INTERFONE("Interfone"),
    PORTAO("Portão"),
    OUTRO("Outro");

    private final String rotulo;

    ElementoInspecao(String rotulo) {
        this.rotulo = rotulo;
    }

    public String rotulo() {
        return rotulo;
    }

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

    public static ElementoInspecao normalizar(String valor) {
        if (valor == null || valor.isBlank()) {
            return OUTRO;
        }
        try {
            return valueOf(valor.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            return OUTRO;
        }
    }

    private static final List<ParElemento> ESPECIFICOS_NA_DESCRICAO = List.of(
            new ParElemento("tomada", TOMADAS_INTERRUPTORES),
            new ParElemento("interruptor", TOMADAS_INTERRUPTORES),
            new ParElemento("quadro eletrico", QUADRO_ELETRICO),
            new ParElemento("quadro de distribuicao", QUADRO_ELETRICO),
            new ParElemento("interfone", INTERFONE)
    );

    private static final List<ParElemento> ELEMENTOS_GERAIS = List.of(
            new ParElemento("tomada", TOMADAS_INTERRUPTORES),
            new ParElemento("interruptor", TOMADAS_INTERRUPTORES),
            new ParElemento("quadro eletrico", QUADRO_ELETRICO),
            new ParElemento("quadro de distribuicao", QUADRO_ELETRICO),
            new ParElemento("interfone", INTERFONE),
            new ParElemento("portao", PORTAO),
            new ParElemento("porta", PORTA),
            new ParElemento("batente", PORTA),
            new ParElemento("macaneta", PORTA),
            new ParElemento("fechadura", PORTA),
            new ParElemento("janela", JANELA_ESQUADRIA),
            new ParElemento("esquadria", JANELA_ESQUADRIA),
            new ParElemento("vidro", JANELA_ESQUADRIA),
            new ParElemento("box", BOX_VEDACAO),
            new ParElemento("ralo", RALO_CAIMENTO),
            new ParElemento("vaso", LOUCAS_METAIS),
            new ParElemento("torneira", LOUCAS_METAIS),
            new ParElemento("louca", LOUCAS_METAIS),
            new ParElemento("registro", LOUCAS_METAIS),
            new ParElemento("bancada", BANCADA_CUBA),
            new ParElemento("cuba", BANCADA_CUBA),
            new ParElemento("pia", BANCADA_CUBA),
            new ParElemento("tanque", TANQUE),
            new ParElemento("guarda-corpo", GUARDA_CORPO),
            new ParElemento("guarda corpo", GUARDA_CORPO),
            new ParElemento("teto", TETO_FORRO),
            new ParElemento("forro", TETO_FORRO),
            new ParElemento("piso", PISO_RODAPE),
            new ParElemento("rodape", PISO_RODAPE),
            new ParElemento("rejunte", REJUNTE_REVESTIMENTO),
            new ParElemento("revestimento", REJUNTE_REVESTIMENTO),
            new ParElemento("azulejo", REJUNTE_REVESTIMENTO),
            new ParElemento("parede", PAREDES)
    );

    public static ElementoInspecao inferir(String elementCode, String area, String descricao) {
        if (elementCode != null && !elementCode.isBlank()) {
            ElementoInspecao normalizado = normalizar(elementCode);
            if (normalizado != OUTRO) {
                return normalizado;
            }
        }

        String descNorm = normalizarTexto(descricao);
        for (ParElemento par : ESPECIFICOS_NA_DESCRICAO) {
            if (descNorm.contains(par.chave)) {
                return par.elemento;
            }
        }

        String areaNorm = normalizarTexto(area);
        for (ParElemento par : ELEMENTOS_GERAIS) {
            if (areaNorm.contains(par.chave)) {
                return par.elemento;
            }
        }

        for (ParElemento par : ELEMENTOS_GERAIS) {
            if (descNorm.contains(par.chave)) {
                return par.elemento;
            }
        }

        return OUTRO;
    }

    private static String normalizarTexto(String texto) {
        if (texto == null) {
            return "";
        }
        return Normalizer.normalize(texto, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT);
    }

    private record ParElemento(String chave, ElementoInspecao elemento) {}
}
