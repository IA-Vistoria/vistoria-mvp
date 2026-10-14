package br.com.vistoriapredial.vistoria.application;

import br.com.vistoriapredial.vistoria.application.ia.ComparacaoEvidenciasIa;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class CapacidadesCapturaServiceTest {

    private static ComparacaoEvidenciasIa provider(boolean suporta) {
        return new ComparacaoEvidenciasIa() {
            @Override public boolean suportaComparacao() { return suporta; }
        };
    }

    @Test
    void exigeFlagEProviderCapazAoMesmoTempo() {
        assertThat(new CapacidadesCapturaService(provider(true), true).complementoFotografico()).isTrue();
        assertThat(new CapacidadesCapturaService(provider(true), false).complementoFotografico()).isFalse();
        assertThat(new CapacidadesCapturaService(provider(false), true).complementoFotografico()).isFalse();
        assertThat(new CapacidadesCapturaService(provider(false), false).complementoFotografico()).isFalse();
    }
}
