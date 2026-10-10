package br.com.vistoriapredial.vistoria.domain;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Taxonomia fechada de categorias de achados identificados na vistoria (F3-2).
 */
public enum CategoriaAchado {
    FISSURA,
    TRINCA,
    UMIDADE_INFILTRACAO,
    MOFO,
    EFLORESCENCIA,
    CORROSAO,
    PINTURA,
    REVESTIMENTO,
    REJUNTE,
    PISO,
    FORRO_TETO,
    ESQUADRIA,
    VIDRO,
    PORTA,
    LOUCA_METAL,
    ELETRICA,
    HIDRAULICA,
    RALO_CAIMENTO,
    LIMPEZA_OBRA,
    OUTRO;

    private static final List<Map.Entry<String, CategoriaAchado>> PRIORIDADES = List.of(
            // Defeitos específicos / patologias (precedência sobre localização)
            Map.entry("MOFO_APARENTE", MOFO),
            Map.entry("FISSURA_APARENTE", FISSURA),
            Map.entry("UMIDADE_OU_MOFO_APARENTE", UMIDADE_INFILTRACAO),
            Map.entry("RACHADURA", FISSURA),
            Map.entry("FISSURA", FISSURA),
            Map.entry("TRINCA", TRINCA),
            Map.entry("BOLOR", MOFO),
            Map.entry("MOFO", MOFO),
            Map.entry("FUNGO", MOFO),
            Map.entry("INFILTRACAO", UMIDADE_INFILTRACAO),
            Map.entry("UMIDADE", UMIDADE_INFILTRACAO),
            Map.entry("EFLORESCENCIA", EFLORESCENCIA),
            Map.entry("CORROSAO", CORROSAO),
            Map.entry("FERRUGEM", CORROSAO),
            Map.entry("SUJEIRA_OBRA", LIMPEZA_OBRA),
            Map.entry("LIMPEZA_DE_OBRA", LIMPEZA_OBRA),
            Map.entry("LIMPEZA_OBRA", LIMPEZA_OBRA),
            Map.entry("SUJEIRA", LIMPEZA_OBRA),
            Map.entry("LIMPEZA", LIMPEZA_OBRA),
            Map.entry("ENTULHO", LIMPEZA_OBRA),
            Map.entry("RESIDUO", LIMPEZA_OBRA),
            // Acabamentos e elementos
            Map.entry("REJUNTE", REJUNTE),
            Map.entry("DESCOLAMENTO", REVESTIMENTO),
            Map.entry("CERAMICA", REVESTIMENTO),
            Map.entry("AZULEJO", REVESTIMENTO),
            Map.entry("REVESTIMENTO", REVESTIMENTO),
            Map.entry("PINTURA", PINTURA),
            Map.entry("MANCHA", PINTURA),
            Map.entry("VIDRO", VIDRO),
            Map.entry("PORTA", PORTA),
            Map.entry("JANELA", ESQUADRIA),
            Map.entry("ESQUADRIA", ESQUADRIA),
            Map.entry("TORNEIRA", LOUCA_METAL),
            Map.entry("LOUCA_METAL", LOUCA_METAL),
            Map.entry("LOUCA", LOUCA_METAL),
            Map.entry("METAL", LOUCA_METAL),
            Map.entry("ELETRICA", ELETRICA),
            Map.entry("TOMADA", ELETRICA),
            Map.entry("INTERRUPTOR", ELETRICA),
            Map.entry("HIDRAULICA", HIDRAULICA),
            Map.entry("RALO_CAIMENTO", RALO_CAIMENTO),
            Map.entry("RALO", RALO_CAIMENTO),
            Map.entry("CAIMENTO", RALO_CAIMENTO),
            Map.entry("FORRO_TETO", FORRO_TETO),
            Map.entry("FORRO", FORRO_TETO),
            Map.entry("TETO", FORRO_TETO),
            Map.entry("PISO", PISO)
    );

    public static CategoriaAchado normalizar(String valor) {
        if (valor == null || valor.isBlank()) {
            return OUTRO;
        }
        String limpo = Normalizer.normalize(valor, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .strip()
                .toUpperCase(Locale.ROOT)
                .replace('-', '_')
                .replace(' ', '_');

        try {
            return CategoriaAchado.valueOf(limpo);
        } catch (IllegalArgumentException ignored) {
            for (Map.Entry<String, CategoriaAchado> entry : PRIORIDADES) {
                if (limpo.equals(entry.getKey())) {
                    return entry.getValue();
                }
            }
            for (Map.Entry<String, CategoriaAchado> entry : PRIORIDADES) {
                if (limpo.contains(entry.getKey())) {
                    return entry.getValue();
                }
            }
            return OUTRO;
        }
    }
}
