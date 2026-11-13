package br.com.vistoriapredial.storage;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.ExpectedCount.once;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class SupabaseStorageServiceTest {

    @Test
    void gravaArquivoNoBucketPrivadoERetornaCaminhoOpaco() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        StorageProperties properties = new StorageProperties("supabase", "https://project.supabase.co", "service-key", "vistoria");
        SupabaseStorageService storage = new SupabaseStorageService(properties, builder);
        MockMultipartFile file = new MockMultipartFile("foto", "cozinha.jpg", "image/jpeg", "foto".getBytes());

        server.expect(once(), requestTo("https://project.supabase.co/storage/v1/object/vistoria/fotos/cozinha.jpg"))
                .andExpect(method(org.springframework.http.HttpMethod.PUT))
                .andExpect(header("Authorization", "Bearer service-key"))
                .andExpect(header("apikey", "service-key"))
                .andRespond(withSuccess());

        assertThat(storage.store(file, "fotos/cozinha.jpg")).isEqualTo("fotos/cozinha.jpg");
        server.verify();
    }

    @Test
    void carregaArquivoPrivadoComTipoDerivadoDoCaminho() throws Exception {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        SupabaseStorageService storage = new SupabaseStorageService(properties(), builder);

        server.expect(once(), requestTo("https://project.supabase.co/storage/v1/object/vistoria/relatorios/vistoria-1.pdf"))
                .andExpect(method(org.springframework.http.HttpMethod.GET))
                .andExpect(header("Authorization", "Bearer service-key"))
                .andExpect(header("apikey", "service-key"))
                .andRespond(withSuccess("pdf".getBytes(), MediaType.APPLICATION_PDF));

        StoredFile storedFile = storage.load("relatorios/vistoria-1.pdf");

        assertThat(storedFile.mediaType()).isEqualTo(MediaType.APPLICATION_PDF);
        assertThat(storedFile.resource().getContentAsByteArray()).containsExactly("pdf".getBytes());
        server.verify();
    }

    @Test
    void excluiArquivoPrivadoDeFormaIdempotente() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        SupabaseStorageService storage = new SupabaseStorageService(properties(), builder);

        server.expect(once(), requestTo("https://project.supabase.co/storage/v1/object/vistoria/fotos/cozinha.jpg"))
                .andExpect(method(org.springframework.http.HttpMethod.DELETE))
                .andExpect(header("Authorization", "Bearer service-key"))
                .andExpect(header("apikey", "service-key"))
                .andRespond(withSuccess());

        storage.delete("fotos/cozinha.jpg");
        server.verify();
    }

    @Test
    void rejeitaCaminhoQueTentaSairDoBucket() {
        SupabaseStorageService storage = new SupabaseStorageService(properties(), RestClient.builder());

        assertThatThrownBy(() -> storage.storeBytes("foto".getBytes(), "fotos/../segredo.jpg"))
                .isInstanceOf(StorageException.class)
                .hasMessage("Caminho de evidência inválido.");
    }

    private StorageProperties properties() {
        return new StorageProperties("supabase", "https://project.supabase.co", "service-key", "vistoria");
    }
}
