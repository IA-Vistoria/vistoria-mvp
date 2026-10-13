package br.com.vistoriapredial.storage;

import br.com.vistoriapredial.vistoria.application.ImageDimensionGuard;
import com.drew.imaging.ImageMetadataReader;
import com.drew.metadata.exif.ExifIFD0Directory;

import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import javax.imageio.IIOImage;
import javax.imageio.stream.MemoryCacheImageOutputStream;
import java.awt.Color;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;

/** Referencial visual único para inferência e coordenadas do relatório. */
public final class ImagemOrientada {
    private ImagemOrientada() { }

    public static BufferedImage ler(byte[] bytes) throws IOException {
        ImageDimensionGuard.validate(bytes);
        return aplicar(bytes, ImageIO.read(new ByteArrayInputStream(bytes)));
    }

    public static BufferedImage aplicar(byte[] bytes, BufferedImage image) {
        if (image == null) return null;
        int orientation = 1;
        try {
            var metadata = ImageMetadataReader.readMetadata(new ByteArrayInputStream(bytes));
            var exif = metadata.getFirstDirectoryOfType(ExifIFD0Directory.class);
            if (exif != null && exif.containsTag(ExifIFD0Directory.TAG_ORIENTATION)) {
                orientation = exif.getInt(ExifIFD0Directory.TAG_ORIENTATION);
            }
        } catch (Exception ignored) {
            // Sem EXIF válido, manter pixels; não tentar adivinhar orientação.
        }
        return orientar(image, orientation);
    }

    static BufferedImage orientar(BufferedImage image, int orientation) {
        if (orientation < 2 || orientation > 8) return image;
        int w = image.getWidth(), h = image.getHeight();
        var output = new BufferedImage(orientation >= 5 ? h : w, orientation >= 5 ? w : h,
                image.getColorModel().hasAlpha() ? BufferedImage.TYPE_INT_ARGB : BufferedImage.TYPE_INT_RGB);
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
                int targetX = x, targetY = y;
                switch (orientation) {
                    case 2 -> targetX = w - 1 - x;
                    case 3 -> { targetX = w - 1 - x; targetY = h - 1 - y; }
                    case 4 -> targetY = h - 1 - y;
                    case 5 -> { targetX = y; targetY = x; }
                    case 6 -> { targetX = h - 1 - y; targetY = x; }
                    case 7 -> { targetX = h - 1 - y; targetY = w - 1 - x; }
                    case 8 -> { targetX = y; targetY = w - 1 - x; }
                    default -> throw new IllegalStateException("Orientação inesperada.");
                }
                output.setRGB(targetX, targetY, image.getRGB(x, y));
            }
        }
        return output;
    }

    public static byte[] jpegParaAnalise(BufferedImage image, int maximum) throws IOException {
        double scale = Math.min(1.0, (double) maximum / Math.max(image.getWidth(), image.getHeight()));
        var resized = new BufferedImage(Math.max(1, (int) Math.round(image.getWidth() * scale)),
                Math.max(1, (int) Math.round(image.getHeight() * scale)), BufferedImage.TYPE_INT_RGB);
        var graphics = resized.createGraphics();
        try {
            graphics.setColor(Color.WHITE);
            graphics.fillRect(0, 0, resized.getWidth(), resized.getHeight());
            graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            graphics.drawImage(image, 0, 0, resized.getWidth(), resized.getHeight(), null);
        } finally { graphics.dispose(); }
        var bytes = new ByteArrayOutputStream();
        var writers = ImageIO.getImageWritersByFormatName("jpeg");
        if (!writers.hasNext()) throw new IOException("Codificador JPEG indisponível.");
        var writer = writers.next();
        try (var output = new MemoryCacheImageOutputStream(bytes)) {
            writer.setOutput(output);
            var params = writer.getDefaultWriteParam();
            params.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
            params.setCompressionQuality(0.88f);
            writer.write(null, new IIOImage(resized, null, null), params);
        } finally { writer.dispose(); }
        return bytes.toByteArray();
    }
}
