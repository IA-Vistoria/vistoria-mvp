package br.com.vistoriapredial.vistoria.domain;

import java.text.Normalizer;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Apoio à inferência por palavras-chave sobre texto livre do provedor.
 * Casa a chave no início de uma palavra (aceita flexões: "rachaduras", "infiltração") em vez de em qualquer
 * trecho ("importante" não contém a palavra "porta") e ignora ocorrências negadas na mesma oração
 * ("não há trinca visível", "sem risco aparente").
 */
final class TextoNormalizado {

    private static final Pattern NEGADOR = Pattern.compile("\\b(nao|sem|nenhum|nenhuma|nem|nunca|ausencia)\\b");
    private static final Pattern FIM_DE_ORACAO = Pattern.compile("[.;,:!?\\n]|\\b(mas|porem|contudo)\\b");
    private static final Map<String, Pattern> INICIO_DE_PALAVRA = new ConcurrentHashMap<>();

    private TextoNormalizado() { }

    static String normalizar(String texto) {
        if (texto == null) {
            return "";
        }
        return Normalizer.normalize(texto, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT);
    }

    /** A chave (já normalizada) aparece iniciando uma palavra do texto normalizado. */
    static boolean contemPalavra(String normalizado, String chave) {
        return padrao(chave).matcher(normalizado).find();
    }

    /** A chave aparece iniciando uma palavra em alguma oração sem negação anterior à ocorrência. */
    static boolean contemSemNegacao(String normalizado, String chave) {
        Matcher achou = padrao(chave).matcher(normalizado);
        while (achou.find()) {
            if (!negadaNaOracao(normalizado, achou.start())) {
                return true;
            }
        }
        return false;
    }

    private static boolean negadaNaOracao(String normalizado, int inicioDaChave) {
        String antes = normalizado.substring(0, inicioDaChave);
        int inicioOracao = 0;
        Matcher fim = FIM_DE_ORACAO.matcher(antes);
        while (fim.find()) {
            inicioOracao = fim.end();
        }
        return NEGADOR.matcher(antes.substring(inicioOracao)).find();
    }

    private static Pattern padrao(String chave) {
        return INICIO_DE_PALAVRA.computeIfAbsent(chave,
                c -> Pattern.compile("(?<![a-z0-9])" + Pattern.quote(c)));
    }
}
