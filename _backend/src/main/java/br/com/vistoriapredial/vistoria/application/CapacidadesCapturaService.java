package br.com.vistoriapredial.vistoria.application;

import br.com.vistoriapredial.vistoria.application.ia.ComparacaoEvidenciasIa;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Capacidades da captura expostas à interface. O complemento fotográfico só existe
 * com a flag ligada E um provider que realmente compara duas imagens; o frontend
 * não deve oferecer captura vinculada fora disso.
 */
@Service
public class CapacidadesCapturaService {

    private final ComparacaoEvidenciasIa comparador;
    private final boolean complementoHabilitado;

    public CapacidadesCapturaService(
            ComparacaoEvidenciasIa comparador,
            @Value("${app.captura.complemento.enabled:false}") boolean complementoHabilitado) {
        this.comparador = comparador;
        this.complementoHabilitado = complementoHabilitado;
    }

    public boolean complementoFotografico() {
        return complementoHabilitado && comparador.suportaComparacao();
    }
}
