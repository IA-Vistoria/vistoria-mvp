package br.com.vistoriapredial.vistoria.domain;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;

/**
 * Tipos de defeito padronizados para consolidação de achados da vistoria (Q2).
 */
public enum TipoDefeito {
    LASCA_FURO_AMASSADO("Lasca, furo ou amassado", List.of("lasca", "furo", "buraco", "amassad", "quebrad", "dano")),
    TRINCA_FISSURA("Trinca ou fissura", List.of("trinca", "fissura", "rachadura")),
    UMIDADE_MOFO("Umidade ou mofo", List.of("umidade", "umido", "umida", "infiltra", "mofo", "bolor", "eflorescen")),
    RISCO_ARRANHAO("Risco ou arranhão", List.of("risco", "arranh", "ranhura")),
    DESALINHAMENTO_FOLGA("Desalinhado ou solto", List.of("desalinhad", "desnivel", "nivelad", "torto", "torta", "folga", "solto", "solta", "mal instalad", "mal fixad")),
    PECA_FALTANTE_OU_QUEBRADA("Peça faltando", List.of("faltando", "ausente", "sem espelho")),
    FALHA_ACABAMENTO("Falha de acabamento", List.of("rolo", "falha", "bolha", "descolad", "desplacad", "respingo")),
    MANCHA("Mancha", List.of("mancha")),
    SUJEIRA("Sujeira de obra", List.of("poeira", "sujeira", "residuo", "entulho")),
    OUTRO("Outro", List.of());

    private final String rotulo;
    private final List<String> palavrasChave;

    TipoDefeito(String rotulo, List<String> palavrasChave) {
        this.rotulo = rotulo;
        this.palavrasChave = palavrasChave;
    }

    public String rotulo() {
        return rotulo;
    }

    public List<String> palavrasChave() {
        return palavrasChave;
    }

    public static TipoDefeito normalizar(String valor) {
        if (valor == null || valor.isBlank()) {
            return OUTRO;
        }
        try {
            return valueOf(valor.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            return OUTRO;
        }
    }

    public static TipoDefeito inferir(String defectCode, String categoriaCodigo, String descricao) {
        if (defectCode != null && !defectCode.isBlank()) {
            TipoDefeito normalizado = normalizar(defectCode);
            if (normalizado != OUTRO) {
                return normalizado;
            }
        }

        if (categoriaCodigo != null && !categoriaCodigo.isBlank()) {
            String cat = normalizarTexto(categoriaCodigo);
            if ("fissura".equals(cat) || "trinca".equals(cat)) {
                return TRINCA_FISSURA;
            }
            if ("umidade_infiltracao".equals(cat) || "umidade".equals(cat)
                    || "mofo".equals(cat) || "eflorescencia".equals(cat)) {
                return UMIDADE_MOFO;
            }
            if ("limpeza_obra".equals(cat) || "limpeza".equals(cat)) {
                return SUJEIRA;
            }
        }

        if (descricao != null && !descricao.isBlank()) {
            String descNorm = normalizarTexto(descricao);
            for (TipoDefeito tipo : values()) {
                if (tipo == OUTRO) {
                    continue;
                }
                for (String chave : tipo.palavrasChave) {
                    if (descNorm.contains(chave)) {
                        return tipo;
                    }
                }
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
}
