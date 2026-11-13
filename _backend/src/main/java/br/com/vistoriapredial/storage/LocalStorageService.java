package br.com.vistoriapredial.storage;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;

/**
 * Implementação de {@link StorageService} que persiste arquivos no sistema
 * de arquivos local do servidor.
 *
 * <p>Usada em desenvolvimento e testes de integração locais. O diretório
 * base é configurável via {@code storage.upload-dir} em {@code application.properties}.</p>
 */
@Service
@ConditionalOnProperty(name = "storage.provider", havingValue = "local", matchIfMissing = true)
public class LocalStorageService implements StorageService {

    private final Path uploadDir;

    @Autowired
    public LocalStorageService(@Value("${storage.upload-dir:uploads}") String uploadDir) {
        this(uploadDir, System.getenv("STORAGE_UPLOAD_DIR"));
    }

    LocalStorageService(String uploadDir, String mountedUploadDir) {
        Path configured = Paths.get(uploadDir).toAbsolutePath().normalize();
        // O valor efetivo do Spring pode ser sobrescrito por fontes de maior prioridade.
        if (mountedUploadDir != null && (mountedUploadDir.isBlank()
                || !configured.equals(Paths.get(mountedUploadDir).toAbsolutePath().normalize()))) {
            throw new StorageException("O diretório de upload difere do volume persistente configurado.");
        }
        this.uploadDir = configured;
        initializeUploadDir();
    }

    /**
     * {@inheritDoc}
     *
     * <p>O arquivo é gravado atomicamente com {@link StandardCopyOption#REPLACE_EXISTING},
     * portanto uma nova chamada com o mesmo {@code fileName} sobrescreve o anterior.</p>
     */
    @Override
    public String store(MultipartFile file, String fileName) {
        validateFile(file, fileName);

        try {
            Path destination = uploadDir.resolve(fileName).normalize();
            Files.copy(file.getInputStream(), destination, StandardCopyOption.REPLACE_EXISTING);
            return uploadDir.getFileName().toString() + "/" + fileName;
        } catch (IOException exception) {
            throw new StorageException("Falha ao gravar arquivo: " + fileName, exception);
        }
    }

    @Override
    public String storeBytes(byte[] conteudo, String fileName) {
        validateBytes(conteudo, fileName);

        try {
            Path destination = uploadDir.resolve(fileName).normalize();
            if (destination.getParent() != null) {
                Files.createDirectories(destination.getParent());
            }
            Files.write(destination, conteudo,
                    java.nio.file.StandardOpenOption.CREATE,
                    java.nio.file.StandardOpenOption.TRUNCATE_EXISTING);
            return uploadDir.getFileName().toString() + "/" + fileName;
        } catch (IOException exception) {
            throw new StorageException("Falha ao gravar arquivo: " + fileName, exception);
        }
    }

    @Override
    public void delete(String relativePath) {
        if (relativePath == null || relativePath.isBlank()) {
            return;
        }
        try {
            Path path = Paths.get(relativePath);
            Path target;
            if (path.isAbsolute() && path.startsWith(uploadDir)) {
                target = path.normalize();
            } else {
                target = resolveStoredPath(relativePath);
            }
            Files.deleteIfExists(target);
        } catch (StorageException ignored) {
            // idempotente para caminhos inválidos ou inexistentes em delete
        } catch (IOException exception) {
            throw new StorageException("Falha ao excluir arquivo: " + relativePath, exception);
        }
    }

    @Override
    public StoredFile load(String relativePath) {
        Path source = resolveStoredPath(relativePath);
        if (!Files.isRegularFile(source)) {
            throw new StorageFileNotFoundException();
        }

        try {
            byte[] content = Files.readAllBytes(source);
            return new StoredFile(
                    new ByteArrayResource(content),
                    mediaTypeFor(source.getFileName().toString()),
                    content.length
            );
        } catch (IOException exception) {
            throw new StorageException("Não foi possível ler o arquivo de evidência.", exception);
        }
    }

    private void validateFile(MultipartFile file, String fileName) {
        if (file == null || file.isEmpty()) {
            throw new StorageException("Arquivo de foto não pode estar vazio");
        }

        Path destination = uploadDir.resolve(fileName).normalize();
        if (!destination.startsWith(uploadDir)) {
            throw new StorageException(
                    "Nome de arquivo inválido — tentativa de path traversal detectada: " + fileName);
        }
    }

    private void validateBytes(byte[] conteudo, String fileName) {
        if (conteudo == null || conteudo.length == 0) {
            throw new StorageException("Arquivo de foto não pode estar vazio");
        }
        if (fileName == null || fileName.isBlank()) {
            throw new StorageException("Nome de arquivo inválido.");
        }

        Path destination = uploadDir.resolve(fileName).normalize();
        if (!destination.startsWith(uploadDir)) {
            throw new StorageException(
                    "Nome de arquivo inválido — tentativa de path traversal detectada: " + fileName);
        }
    }

    private void initializeUploadDir() {
        try {
            Files.createDirectories(uploadDir);
        } catch (IOException exception) {
            throw new StorageException(
                    "Não foi possível criar o diretório de upload: " + uploadDir, exception);
        }
    }

    private Path resolveStoredPath(String relativePath) {
        if (relativePath == null || relativePath.isBlank()) {
            throw new StorageException("Caminho de evidência inválido.");
        }

        Path requested;
        try {
            requested = Paths.get(relativePath);
        } catch (RuntimeException exception) {
            throw new StorageException("Caminho de evidência inválido.", exception);
        }

        if (requested.isAbsolute() || requested.normalize().startsWith("..")) {
            throw new StorageException("Caminho de evidência inválido.");
        }

        for (Path segment : requested) {
            if ("..".equals(segment.toString())) {
                throw new StorageException("Caminho de evidência inválido.");
            }
        }

        Path relativeToUploadDir = requested.getNameCount() > 1
                && requested.getName(0).toString().equals(uploadDir.getFileName().toString())
                ? requested.subpath(1, requested.getNameCount())
                : requested;

        Path source = uploadDir.resolve(relativeToUploadDir).normalize();
        if (!source.startsWith(uploadDir)) {
            throw new StorageException("Caminho de evidência inválido.");
        }
        return source;
    }

    private MediaType mediaTypeFor(String fileName) {
        String normalized = fileName.toLowerCase(java.util.Locale.ROOT);
        if (normalized.endsWith(".jpg")) {
            return MediaType.IMAGE_JPEG;
        }
        if (normalized.endsWith(".png")) {
            return MediaType.IMAGE_PNG;
        }
        if (normalized.endsWith(".webp")) {
            return MediaType.parseMediaType("image/webp");
        }
        if (normalized.endsWith(".pdf")) {
            return MediaType.APPLICATION_PDF;
        }
        throw new StorageException("O tipo do arquivo de evidência não é permitido.");
    }
}
