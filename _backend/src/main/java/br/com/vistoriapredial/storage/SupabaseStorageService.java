package br.com.vistoriapredial.storage;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Locale;

@Service
@ConditionalOnProperty(name = "storage.provider", havingValue = "supabase")
public class SupabaseStorageService implements StorageService {
    private final StorageProperties properties;
    private final RestClient client;

    public SupabaseStorageService(StorageProperties properties, RestClient.Builder builder) {
        this.properties = properties;
        this.client = builder.baseUrl(properties.endpoint()).build();
    }

    @Override
    public String store(MultipartFile file, String fileName) {
        try {
            return write(file.getBytes(), fileName, file.getContentType());
        } catch (IOException exception) {
            throw new StorageException("Falha ao ler arquivo enviado", exception);
        }
    }

    @Override
    public String storeBytes(byte[] conteudo, String fileName) {
        return write(conteudo, fileName, mediaType(fileName).toString());
    }

    @Override
    public StoredFile load(String relativePath) {
        String path = validPath(relativePath);
        try {
            byte[] content = client.get().uri(objectUri(path))
                    .headers(this::authorize)
                    .retrieve().body(byte[].class);
            if (content == null) throw new StorageFileNotFoundException();
            return new StoredFile(new ByteArrayResource(content), mediaType(path), content.length);
        } catch (RestClientException exception) {
            throw new StorageFileNotFoundException();
        }
    }

    @Override
    public void delete(String relativePath) {
        if (relativePath == null || relativePath.isBlank()) return;
        String path = validPath(relativePath);
        try {
            client.delete().uri(objectUri(path))
                    .headers(this::authorize).retrieve().toBodilessEntity();
        } catch (RestClientException ignored) { }
    }

    private String write(byte[] content, String fileName, String contentType) {
        String path = validPath(fileName);
        if (content == null || content.length == 0) throw new StorageException("Arquivo de foto não pode estar vazio");
        try {
            client.put().uri(objectUri(path))
                    .headers(headers -> {
                        authorize(headers);
                        headers.set("x-upsert", "true");
                    })
                    .contentType(MediaType.parseMediaType(contentType == null ? mediaType(path).toString() : contentType))
                    .body(content).retrieve().toBodilessEntity();
            return path;
        } catch (RestClientException exception) {
            throw new StorageException("Falha ao gravar arquivo: " + path, exception);
        }
    }

    private String validPath(String path) {
        if (path == null || path.isBlank() || path.startsWith("/") || path.contains(".."))
            throw new StorageException("Caminho de evidência inválido.");
        return path;
    }

    private String objectUri(String path) {
        return "/storage/v1/object/" + properties.bucket() + "/" + path;
    }

    private void authorize(org.springframework.http.HttpHeaders headers) {
        headers.setBearerAuth(properties.serviceKey());
        headers.set("apikey", properties.serviceKey());
    }

    private MediaType mediaType(String path) {
        String value = path.toLowerCase(Locale.ROOT);
        if (value.endsWith(".jpg") || value.endsWith(".jpeg")) return MediaType.IMAGE_JPEG;
        if (value.endsWith(".png")) return MediaType.IMAGE_PNG;
        if (value.endsWith(".webp")) return MediaType.parseMediaType("image/webp");
        if (value.endsWith(".pdf")) return MediaType.APPLICATION_PDF;
        throw new StorageException("O tipo do arquivo de evidência não é permitido.");
    }
}
