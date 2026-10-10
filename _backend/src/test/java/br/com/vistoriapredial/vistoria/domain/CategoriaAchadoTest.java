package br.com.vistoriapredial.vistoria.domain;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

import static org.assertj.core.api.Assertions.assertThat;

class CategoriaAchadoTest {

    @ParameterizedTest
    @CsvSource({
            "FISSURA, FISSURA",
            "fissura, FISSURA",
            "TRINCA, TRINCA",
            "trinca, TRINCA",
            "UMIDADE_INFILTRACAO, UMIDADE_INFILTRACAO",
            "MOFO, MOFO",
            "EFLORESCENCIA, EFLORESCENCIA",
            "CORROSAO, CORROSAO",
            "PINTURA, PINTURA",
            "REVESTIMENTO, REVESTIMENTO",
            "REJUNTE, REJUNTE",
            "PISO, PISO",
            "FORRO_TETO, FORRO_TETO",
            "ESQUADRIA, ESQUADRIA",
            "VIDRO, VIDRO",
            "PORTA, PORTA",
            "LOUCA_METAL, LOUCA_METAL",
            "ELETRICA, ELETRICA",
            "HIDRAULICA, HIDRAULICA",
            "RALO_CAIMENTO, RALO_CAIMENTO",
            "LIMPEZA_OBRA, LIMPEZA_OBRA",
            "OUTRO, OUTRO"
    })
    void deveReconhecerCodigosExatos(String entrada, CategoriaAchado esperado) {
        assertThat(CategoriaAchado.normalizar(entrada)).isEqualTo(esperado);
    }

    @ParameterizedTest
    @CsvSource({
            "ELÉTRICA, ELETRICA",
            "elétrica, ELETRICA",
            "HIDRÁULICA, HIDRAULICA",
            "hidráulica, HIDRAULICA",
            "INFILTRAÇÃO, UMIDADE_INFILTRACAO",
            "infiltração, UMIDADE_INFILTRACAO",
            "CORROSÃO, CORROSAO",
            "EFLORESCÊNCIA, EFLORESCENCIA",
            "LOUÇA_METAL, LOUCA_METAL"
    })
    void deveNormalizarAcentosEDiacriticos(String entrada, CategoriaAchado esperado) {
        assertThat(CategoriaAchado.normalizar(entrada)).isEqualTo(esperado);
    }

    @ParameterizedTest
    @CsvSource({
            "Rachadura, FISSURA",
            "RACHADURA NA PAREDE, FISSURA",
            "FISSURA_APARENTE, FISSURA",
            "mancha de umidade, UMIDADE_INFILTRACAO",
            "UMIDADE_OU_MOFO_APARENTE, UMIDADE_INFILTRACAO",
            "Bolor no teto, MOFO",
            "Fungo na parede, MOFO",
            "sujeira de obra, LIMPEZA_OBRA",
            "Restos de entulho, LIMPEZA_OBRA",
            "Janela desalinhada, ESQUADRIA",
            "Azulejo solto, REVESTIMENTO",
            "Ralo entupido, RALO_CAIMENTO"
    })
    void deveMapearSinonimosEDescricoes(String entrada, CategoriaAchado esperado) {
        assertThat(CategoriaAchado.normalizar(entrada)).isEqualTo(esperado);
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "   ", "CODIGO_INEXISTENTE", "QUALQUER_COISA"})
    void deveRetornarOutroParaDesconhecidoOuVazio(String entrada) {
        assertThat(CategoriaAchado.normalizar(entrada)).isEqualTo(CategoriaAchado.OUTRO);
    }

    @Test
    void deveRetornarOutroParaNulo() {
        assertThat(CategoriaAchado.normalizar(null)).isEqualTo(CategoriaAchado.OUTRO);
    }
}
