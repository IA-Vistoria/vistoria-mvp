package br.com.vistoriapredial.vistoria.application;

import br.com.vistoriapredial.vistoria.application.exception.InvalidEvidenceException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;

import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class EvidenceFileValidatorTest {

    private final EvidenceFileValidator validator = new EvidenceFileValidator();

    @ParameterizedTest
    @MethodSource("validEvidenceFiles")
    void shouldAcceptAllowedImageSignatures(String contentType, byte[] content, String extension) {
        MockMultipartFile file = new MockMultipartFile("file", "arquivo", contentType, content);

        ValidatedEvidence result = validator.validate(file);

        assertThat(result.extension()).isEqualTo(extension);
        assertThat(result.mediaType()).isEqualTo(MediaType.parseMediaType(contentType));
    }

    @Test
    void shouldRejectPngMimeWithTextBytes() {
        MockMultipartFile file = new MockMultipartFile(
                "file", "fraude.png", MediaType.IMAGE_PNG_VALUE, "não é png".getBytes());

        assertThatThrownBy(() -> validator.validate(file))
                .isInstanceOf(InvalidEvidenceException.class)
                .hasMessageContaining("conteúdo não corresponde");
    }

    @Test
    void shouldAcceptFileWithExactlySevenMebibytes() {
        byte[] content = jpegWithSize(7 * 1024 * 1024);
        MockMultipartFile file = new MockMultipartFile(
                "file", "limite.jpg", MediaType.IMAGE_JPEG_VALUE, content);

        ValidatedEvidence result = validator.validate(file);

        assertThat(result.extension()).isEqualTo(".jpg");
        assertThat(result.mediaType()).isEqualTo(MediaType.IMAGE_JPEG);
    }

    @Test
    void shouldRejectFileLargerThanSevenMebibytes() {
        byte[] content = jpegWithSize(7 * 1024 * 1024 + 1);
        MockMultipartFile file = new MockMultipartFile(
                "file", "grande.jpg", MediaType.IMAGE_JPEG_VALUE, content);

        assertThatThrownBy(() -> validator.validate(file))
                .isInstanceOf(InvalidEvidenceException.class)
                .hasMessageContaining("7 MB");
    }

    @Test
    void shouldRejectEmptyFile() {
        MockMultipartFile file = new MockMultipartFile(
                "file", "vazio.jpg", MediaType.IMAGE_JPEG_VALUE, new byte[0]);

        assertThatThrownBy(() -> validator.validate(file))
                .isInstanceOf(InvalidEvidenceException.class)
                .hasMessageContaining("vazio");
    }

    @Test
    void shouldRejectUnsupportedContentType() {
        MockMultipartFile file = new MockMultipartFile(
                "file", "arquivo.gif", MediaType.IMAGE_GIF_VALUE, new byte[] {'G', 'I', 'F'});

        assertThatThrownBy(() -> validator.validate(file))
                .isInstanceOf(InvalidEvidenceException.class)
                .hasMessageContaining("JPEG, PNG ou WebP");
    }

    @ParameterizedTest @MethodSource("excessiveDimensions")
    void rejectsDimensionsBeforeAnyDecode(String mime, byte[] header) {
        var file = new MockMultipartFile("file", "fixture", mime, header);
        assertThatThrownBy(() -> validator.validate(file))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("25 megapixels");
    }
    static Stream<Arguments> excessiveDimensions() {
        return Stream.of(
                Arguments.of("image/png", ImageMetadataFixtures.pngHeader(5001, 5000)),
                Arguments.of("image/png", ImageMetadataFixtures.pngHeader(10001, 1)),
                Arguments.of("image/png", ImageMetadataFixtures.pngHeader(1, 10001)),
                Arguments.of("image/png", ImageMetadataFixtures.pngHeader(Integer.MAX_VALUE, Integer.MAX_VALUE)),
                Arguments.of("image/jpeg", ImageMetadataFixtures.jpegHeader(5001, 5000)),
                Arguments.of("image/jpeg", ImageMetadataFixtures.jpegHeader(10001, 1)),
                Arguments.of("image/webp", ImageMetadataFixtures.webpHeader(5001, 5000)),
                Arguments.of("image/webp", ImageMetadataFixtures.webpHeader(10001, 1)),
                Arguments.of("image/webp", ImageMetadataFixtures.webpLosslessHeader(5001, 5000)),
                Arguments.of("image/webp", ImageMetadataFixtures.webpLosslessHeader(10001, 1)));
    }
    @ParameterizedTest @MethodSource("boundaryDimensions")
    void acceptsExactLimitsFromMetadataWithoutDecoding(String mime, byte[] header, String extension) {
        var file = new MockMultipartFile("file", "boundary", mime, header);
        assertThat(validator.validate(file).extension()).isEqualTo(extension);
    }
    static Stream<Arguments> boundaryDimensions() {
        return Stream.of(
                Arguments.of("image/png", ImageMetadataFixtures.pngHeader(5000, 5000), ".png"),
                Arguments.of("image/png", ImageMetadataFixtures.pngHeader(10000, 1), ".png"),
                Arguments.of("image/png", ImageMetadataFixtures.pngHeader(1, 10000), ".png"),
                Arguments.of("image/jpeg", ImageMetadataFixtures.jpegHeader(5000, 5000), ".jpg"),
                Arguments.of("image/webp", ImageMetadataFixtures.webpHeader(10000, 1), ".webp"),
                Arguments.of("image/webp", ImageMetadataFixtures.webpLosslessHeader(5000, 5000), ".webp"));
    }
    @Test void rejectsSignatureWithoutDimensionMetadata() {
        var file = new MockMultipartFile("file", "truncated.png", "image/png", new byte[]{(byte)137,80,78,71,13,10,26,10});
        assertThatThrownBy(() -> validator.validate(file)).isInstanceOf(IllegalArgumentException.class);
    }

    private static Stream<Arguments> validEvidenceFiles() {
        return Stream.of(
                Arguments.of(MediaType.IMAGE_JPEG_VALUE,
                        ImageMetadataFixtures.tiny("jpg"), ".jpg"),
                Arguments.of(MediaType.IMAGE_PNG_VALUE,
                        ImageMetadataFixtures.tiny("png"), ".png"),
                Arguments.of("image/webp",
                        ImageMetadataFixtures.tiny("webp"), ".webp")
        );
    }

    private byte[] jpegWithSize(int size) {
        byte[] content = new byte[size];
        byte[] jpeg = ImageMetadataFixtures.tiny("jpg");
        System.arraycopy(jpeg, 0, content, 0, jpeg.length);
        return content;
    }
}
