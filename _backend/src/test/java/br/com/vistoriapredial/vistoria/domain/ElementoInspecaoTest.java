package br.com.vistoriapredial.vistoria.domain;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("Catálogo de Elementos de Inspeção por Tipo de Ambiente")
class ElementoInspecaoTest {

    @ParameterizedTest
    @EnumSource(TipoAmbiente.class)
    @DisplayName("Todo TipoAmbiente deve possuir elementos sugeridos mapeados no catálogo")
    void todoTipoAmbienteDevePossuirElementosMapeados(TipoAmbiente tipo) {
        List<ElementoInspecao> elementos = ElementoInspecao.elementosPara(tipo);

        assertThat(elementos)
                .as("Elementos sugeridos para %s", tipo)
                .isNotNull()
                .isNotEmpty();
    }

    @Test
    @DisplayName("Ambiente nulo deve recorrer aos elementos do tipo OUTRO")
    void tipoNuloDeveRecorrerAOutro() {
        List<ElementoInspecao> elementosNulo = ElementoInspecao.elementosPara(null);
        List<ElementoInspecao> elementosOutro = ElementoInspecao.elementosPara(TipoAmbiente.OUTRO);

        assertThat(elementosNulo).isEqualTo(elementosOutro);
    }

    @Test
    @DisplayName("Banheiro deve conter elementos críticos de hidráulica, vedação e revestimento")
    void banheiroDeveConterElementosCriticos() {
        List<ElementoInspecao> elementos = ElementoInspecao.elementosPara(TipoAmbiente.BANHEIRO);

        assertThat(elementos).contains(
                ElementoInspecao.BOX_VEDACAO,
                ElementoInspecao.RALO_CAIMENTO,
                ElementoInspecao.REJUNTE_REVESTIMENTO,
                ElementoInspecao.LOUCAS_METAIS,
                ElementoInspecao.BANCADA_CUBA,
                ElementoInspecao.TETO_FORRO,
                ElementoInspecao.PORTA
        );
    }

    @Test
    @DisplayName("Cozinha deve conter bancada, pontos de água/gás e tomadas")
    void cozinhaDeveConterElementosCriticos() {
        List<ElementoInspecao> elementos = ElementoInspecao.elementosPara(TipoAmbiente.COZINHA);

        assertThat(elementos).contains(
                ElementoInspecao.BANCADA_CUBA,
                ElementoInspecao.REJUNTE_REVESTIMENTO,
                ElementoInspecao.PONTOS_AGUA_GAS,
                ElementoInspecao.TOMADAS_INTERRUPTORES,
                ElementoInspecao.PISO_RODAPE,
                ElementoInspecao.TETO_FORRO,
                ElementoInspecao.JANELA_ESQUADRIA
        );
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
            "importante verificar a mancha|OUTRO",
            "o arquiteto notou fissura|OUTRO",
            "projeto original sem retoque|OUTRO",
            "cópia do rejunte falhando|REJUNTE_REVESTIMENTO",
            "tomada com espelho solto|TOMADAS_INTERRUPTORES",
            "porta empenada perto do batente|PORTA",
            "portão da garagem desalinhado|PORTAO",
            "teto com mancha escura|TETO_FORRO",
            "ressalto no encontro com a laje|OUTRO"
    })
    @DisplayName("Inferência casa palavras inteiras e não trechos de outras palavras")
    void inferenciaUsaPalavraInteira(String descricao, ElementoInspecao esperado) {
        assertThat(ElementoInspecao.inferir(null, "", descricao)).isEqualTo(esperado);
    }

    @Test
    @DisplayName("Código explícito do provedor tem precedência sobre o texto")
    void codigoExplicitoTemPrecedencia() {
        assertThat(ElementoInspecao.inferir("JANELA_ESQUADRIA", "", "importante verificar"))
                .isEqualTo(ElementoInspecao.JANELA_ESQUADRIA);
    }

    @Test
    @DisplayName("Área informada pelo provedor continua valendo (acento e caixa ignorados)")
    void areaContinuaValendo() {
        assertThat(ElementoInspecao.inferir(null, "Rodapé", "arranhão leve"))
                .isEqualTo(ElementoInspecao.PISO_RODAPE);
    }
}

