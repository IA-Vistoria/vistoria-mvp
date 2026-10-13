package br.com.vistoriapredial.storage;

import org.junit.jupiter.api.Test;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import javax.imageio.ImageIO;
import static org.assertj.core.api.Assertions.assertThat;

class ImagemOrientadaTest {
    @Test
    void redimensionaDepoisDeOrientarEPreservaProporcao() throws Exception {
        var image = new BufferedImage(3000, 1500, BufferedImage.TYPE_INT_RGB);
        var oriented = ImagemOrientada.orientar(image, 6);
        var jpeg = ImagemOrientada.jpegParaAnalise(oriented, 1920);
        var decoded = ImageIO.read(new ByteArrayInputStream(jpeg));
        assertThat(decoded.getWidth()).isEqualTo(960);
        assertThat(decoded.getHeight()).isEqualTo(1920);
        assertThat(ImagemOrientada.ler(jpeg).getHeight()).isEqualTo(1920);
    }

    @Test
    void exifInvalidoNaoMudaAPosicao() {
        var image = new BufferedImage(3, 2, BufferedImage.TYPE_INT_RGB);
        image.setRGB(0, 0, 0x123456);
        assertThat(ImagemOrientada.aplicar(new byte[]{1, 2}, image)).isSameAs(image);
    }
}
