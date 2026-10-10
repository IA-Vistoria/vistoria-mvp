package br.com.vistoriapredial.vistoria.domain;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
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
}
