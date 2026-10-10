package br.com.vistoriapredial.vistoria.domain;

import br.com.vistoriapredial.vistoria.application.exception.AnalysisRetryLimitException;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ImagemVistoriaTest {

    @Test
    void devePermitirAteTresReanalisesELancarExcecaoNaQuarta() {
        ImagemVistoria imagem = new ImagemVistoria();
        imagem.setUrl("uploads/teste.jpg");
        imagem.falharAnaliseIndividual();

        assertThat(imagem.getTentativasReanalise()).isEqualTo(0);

        // 1ª reanálise
        imagem.registrarReanalise();
        assertThat(imagem.getTentativasReanalise()).isEqualTo(1);
        assertThat(imagem.getStatusAnalise()).isEqualTo(StatusAnaliseImagem.PENDENTE);

        // 2ª reanálise
        imagem.falharAnaliseIndividual();
        imagem.registrarReanalise();
        assertThat(imagem.getTentativasReanalise()).isEqualTo(2);

        // 3ª reanálise
        imagem.falharAnaliseIndividual();
        imagem.registrarReanalise();
        assertThat(imagem.getTentativasReanalise()).isEqualTo(3);

        // 4ª reanálise deve estourar o limite de 3
        imagem.falharAnaliseIndividual();
        assertThatThrownBy(imagem::registrarReanalise)
                .isInstanceOf(AnalysisRetryLimitException.class)
                .hasMessage("Esta foto já foi analisada de novo 3 vezes. Remova e tire outra.");

        assertThat(imagem.getTentativasReanalise()).isEqualTo(3);
    }
}
