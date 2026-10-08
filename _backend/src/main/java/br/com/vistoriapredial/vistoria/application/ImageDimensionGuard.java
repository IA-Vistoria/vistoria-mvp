package br.com.vistoriapredial.vistoria.application;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.MemoryCacheImageInputStream;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

/** Examina somente metadados, antes que qualquer decoder aloque pixels. */
public final class ImageDimensionGuard {
    private static final long MAX_PIXELS = 25_000_000L;
    private static final long MAX_AXIS = 10_000L;
    private ImageDimensionGuard() {}

    public static void validate(byte[] bytes) {
        validateDimensions(dimensions(bytes));
    }

    private static Dimensions dimensions(byte[] bytes) {
        // O runtime padrão não possui leitor WebP; preservar esse formato sem
        // plugin exige ler apenas as dimensões dos headers RIFF/VP8.
        if (bytes.length >= 12 && fourCC(bytes, 0, "RIFF") && fourCC(bytes, 8, "WEBP")) {
            return webpDimensions(bytes);
        }
        try (var input = new MemoryCacheImageInputStream(new ByteArrayInputStream(bytes))) {
            var readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw invalidMetadata();
            ImageReader reader = readers.next();
            try {
                reader.setInput(input, true, true);
                return new Dimensions(reader.getWidth(0), reader.getHeight(0));
            } finally {
                reader.dispose();
            }
        } catch (IOException exception) {
            throw new IllegalArgumentException("Não foi possível ler as dimensões da imagem.", exception);
        }
    }

    private static Dimensions webpDimensions(byte[] bytes) {
        long end = littleEndian(bytes, 4, 4) + 8;
        if (end > bytes.length || end < 20) throw invalidMetadata();
        long offset = 12;
        Dimensions canvas = null;
        while (offset + 8 <= end) {
            int header = (int) offset;
            long length = littleEndian(bytes, header + 4, 4);
            long next = offset + 8 + length + (length & 1);
            if (next > end) throw invalidMetadata();
            int data = header + 8;
            Dimensions frame = null;
            if (fourCC(bytes, header, "VP8X")) {
                if (length != 10) throw invalidMetadata();
                canvas = new Dimensions(littleEndian(bytes, data + 4, 3) + 1,
                        littleEndian(bytes, data + 7, 3) + 1);
                // O canvas também deve respeitar o limite antes dos chunks de pixels.
                validateDimensions(canvas);
            } else if (fourCC(bytes, header, "VP8L")) {
                if (length < 5 || (bytes[data] & 255) != 0x2f) throw invalidMetadata();
                long packed = littleEndian(bytes, data + 1, 4);
                frame = new Dimensions((packed & 0x3fff) + 1, ((packed >>> 14) & 0x3fff) + 1);
            } else if (fourCC(bytes, header, "VP8 ")) {
                if (length < 10 || (bytes[data] & 1) != 0
                        || (bytes[data + 3] & 255) != 0x9d || bytes[data + 4] != 1 || bytes[data + 5] != 0x2a) {
                    throw invalidMetadata();
                }
                frame = new Dimensions(littleEndian(bytes, data + 6, 2) & 0x3fff,
                        littleEndian(bytes, data + 8, 2) & 0x3fff);
            }
            if (frame != null) {
                validateDimensions(frame);
                if (canvas == null) return frame;
            }
            offset = next;
        }
        if (canvas != null) return canvas;
        throw invalidMetadata();
    }

    private static void validateDimensions(Dimensions dimensions) {
        long width = dimensions.width(); long height = dimensions.height();
        if (width <= 0 || height <= 0) throw invalidMetadata();
        if (width > MAX_AXIS || height > MAX_AXIS || width * height > MAX_PIXELS) {
            throw new IllegalArgumentException(
                    "A imagem deve ter no máximo 25 megapixels e 10.000 pixels em cada dimensão.");
        }
    }
    private static long littleEndian(byte[] bytes, int start, int size) {
        long value = 0;
        for (int i = 0; i < size; i++) value |= (long) (bytes[start + i] & 255) << (8 * i);
        return value;
    }
    private static boolean fourCC(byte[] bytes, int start, String value) {
        return new String(bytes, start, 4, StandardCharsets.US_ASCII).equals(value);
    }
    private static IllegalArgumentException invalidMetadata() {
        return new IllegalArgumentException("Não foi possível ler as dimensões da imagem.");
    }
    private record Dimensions(long width, long height) {}
}
