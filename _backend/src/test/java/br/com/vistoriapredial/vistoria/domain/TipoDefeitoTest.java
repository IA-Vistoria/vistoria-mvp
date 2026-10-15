package br.com.vistoriapredial.vistoria.domain;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("Inferência do tipo de defeito")
class TipoDefeitoTest {

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
            "rachadura na parede|TRINCA_FISSURA",
            "rachaduras no teto|TRINCA_FISSURA",
            "mancha de umidade no canto|UMIDADE_MOFO",
            "infiltração aparente|UMIDADE_MOFO",
            "porta desalinhada do batente|DESALINHAMENTO_FOLGA",
            "risco profundo no vidro|RISCO_ARRANHAO",
            "lasca na bancada|LASCA_FURO_AMASSADO",
            "tomada sem espelho|PECA_FALTANTE_OU_QUEBRADA"
    })
    @DisplayName("Descrição afirmativa continua sendo classificada")
    void afirmativaClassifica(String descricao, TipoDefeito esperado) {
        assertThat(TipoDefeito.inferir(null, null, descricao)).isEqualTo(esperado);
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
            "não há trinca visível|OUTRO",
            "sem risco aparente; nenhuma bolha|OUTRO",
            "nenhuma mancha de umidade na parede|OUTRO",
            "ausência de mofo nesta área|OUTRO",
            "sem sinais de fissura, mas há uma lasca no canto|LASCA_FURO_AMASSADO"
    })
    @DisplayName("Negação não vira defeito por palavra-chave")
    void negacaoNaoViraDefeito(String descricao, TipoDefeito esperado) {
        assertThat(TipoDefeito.inferir(null, null, descricao)).isEqualTo(esperado);
    }

    @Test
    @DisplayName("Código do provedor e categoria têm precedência sobre o texto")
    void codigoETemPrecedencia() {
        assertThat(TipoDefeito.inferir("MANCHA", null, "não há trinca")).isEqualTo(TipoDefeito.MANCHA);
        assertThat(TipoDefeito.inferir(null, "FISSURA", "texto qualquer")).isEqualTo(TipoDefeito.TRINCA_FISSURA);
    }
}
