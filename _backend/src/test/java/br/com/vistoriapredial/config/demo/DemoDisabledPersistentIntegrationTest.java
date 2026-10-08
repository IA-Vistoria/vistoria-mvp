package br.com.vistoriapredial.config.demo;

import br.com.vistoriapredial.config.security.JwtService;
import br.com.vistoriapredial.storage.StorageService;
import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import br.com.vistoriapredial.vistoria.application.ImageMetadataFixtures;
import br.com.vistoriapredial.vistoria.application.VistoriaService;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoria;
import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoriaDocumentFactory;
import br.com.vistoriapredial.vistoria.application.command.AmbienteRoteiroCommand;
import br.com.vistoriapredial.vistoria.application.command.CriarVistoriaCommand;
import br.com.vistoriapredial.vistoria.domain.*;
import br.com.vistoriapredial.vistoria.persistence.VistoriaRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.*;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.context.transaction.TestTransaction;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.io.IOException;
import java.nio.file.*;
import java.time.LocalDateTime;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"spring.datasource.url=jdbc:h2:mem:demo-disabled-persistent;MODE=Oracle;DB_CLOSE_DELAY=-1", "app.demo.mode=false"})
@AutoConfigureMockMvc
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class DemoDisabledPersistentIntegrationTest {
    static Path uploads;
    @DynamicPropertySource static void storage(DynamicPropertyRegistry properties) throws IOException {
        uploads = Files.createTempDirectory("demo-disabled-persistent-");
        properties.add("storage.upload-dir", () -> uploads.toString());
    }
    @Autowired MockMvc mvc;
    @Autowired UsuarioRepository users;
    @Autowired VistoriaRepository inspections;
    @Autowired VistoriaService service;
    @Autowired StorageService storage;
    @Autowired JwtService jwt;
    @Autowired PasswordEncoder passwords;
    @Autowired ObjectMapper mapper;
    @Autowired JdbcTemplate jdbc;
    @Autowired PlatformTransactionManager transactions;
    Usuario demo;
    long inspectionId;
    String oldToken;
    Path photo;
    byte[] bytes;
    String originalHash;

    @BeforeAll void persistedFixtures() throws Exception {
        // Replica a conta retida depois de desligar a flag; não executa o seeder.
        originalHash = passwords.encode("senha-demo-persistida-apenas-teste");
        demo = users.saveAndFlush(new Usuario("Conta demo", DemoDataSeeder.DEMO_EMAIL, originalHash, PerfilEnum.ROLE_CLIENTE));
        oldToken = jwt.generateToken(demo.getEmail(), demo.getId(), "ROLE_CLIENTE");
        var inspection = service.criarVistoria(demo, new CriarVistoriaCommand("Endereço fixture demo", TipoImovel.APARTAMENTO,
                List.of(new AmbienteRoteiroCommand(null, TipoAmbiente.SALA, "Sala"))));
        inspectionId = inspection.getId(); bytes = ImageMetadataFixtures.tiny("jpg");
        String path = storage.store(new MockMultipartFile("file", "demo-fixture.jpg", "image/jpeg", bytes), "demo-persistida.jpg");
        photo = uploads.resolve("demo-persistida.jpg");
        new TransactionTemplate(transactions).executeWithoutResult(tx -> {
            var current = inspections.findById(inspectionId).orElseThrow();
            var image = new ImagemVistoria(current, current.getAmbientes().getFirst(), CategoriaEvidencia.VISAO_GERAL, path, LocalDateTime.now());
            try {
                image.registrarAnaliseIndividual(mapper.writeValueAsString(new AnaliseVistoriaDocumentFactory.ObservacaoImagem(
                        path, AnaliseVistoria.QualidadeEvidencia.SUFICIENTE, "Registro demonstrativo da fixture.", List.of(), null, List.of())));
            } catch (IOException exception) { throw new java.io.UncheckedIOException(exception); }
            current.getImagens().add(image); inspections.saveAndFlush(current);
        });
    }
    @AfterAll void cleanupStorage() throws IOException {
        try (var paths = Files.walk(uploads)) {
            for (Path path : paths.sorted(Comparator.reverseOrder()).toList()) Files.delete(path);
        }
    }
    @AfterEach void preservesPersistentDemoData() throws Exception {
        var retained = users.findById(demo.getId()).orElseThrow();
        assertThat(retained.getEmail()).isEqualTo(DemoDataSeeder.DEMO_EMAIL);
        assertThat(retained.getSenha()).isEqualTo(originalHash);
        assertThat(retained.getAuthVersion()).isZero();
        var inspection = inspections.findById(inspectionId).orElseThrow();
        assertThat(inspection.getStatus()).isEqualTo(VistoriaStatus.EM_RASCUNHO);
        assertThat(inspection.getImagens()).hasSize(1);
        assertThat(Files.readAllBytes(photo)).isEqualTo(bytes);
    }
    @Test void persistedDemoLocalPasswordCannotLogin() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("email", DemoDataSeeder.DEMO_EMAIL, "senha", "senha-demo-persistida-apenas-teste"))))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.token").doesNotExist());
    }
    @Test void demoEndpointCannotLoginWithPersistedAccount() throws Exception {
        mvc.perform(post("/api/auth/demo-login")).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.token").doesNotExist());
    }
    @Test void previousDemoJwtCannotAccessPersistedResources() throws Exception {
        for (String path : List.of("/api/vistorias/minhas", "/api/vistorias/" + inspectionId)) {
            mvc.perform(get(path).header("Authorization", "Bearer " + oldToken))
                    .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.status").value(401))
                    .andExpect(jsonPath("$.content").doesNotExist()).andExpect(jsonPath("$.endereco").doesNotExist());
        }
    }
    @Test void ordinaryClientPasswordAndJwtStillWork() throws Exception {
        var client = users.saveAndFlush(new Usuario("Cliente comum", UUID.randomUUID() + "@example.test",
                passwords.encode("senha-cliente-comum-apenas-teste"), PerfilEnum.ROLE_CLIENTE));
        var response = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("email", client.getEmail(), "senha", "senha-cliente-comum-apenas-teste"))))
                .andExpect(status().isOk()).andReturn().getResponse();
        String token = mapper.readTree(response.getContentAsByteArray()).get("token").asText();
        mvc.perform(get("/api/vistorias/minhas").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk()).andExpect(jsonPath("$.content").isEmpty());
    }
    @ParameterizedTest @ValueSource(strings = {"demo@vistoria.app", "DEMO@VISTORIA.APP", "Demo@Vistoria.App"})
    void publicRegistrationCannotUseReservedAddress(String email) throws Exception {
        long count = users.count();
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("nome", "Tentativa", "email", email, "senha", "SenhaRegistroFixture123!"))))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.token").doesNotExist());
        assertThat(users.count()).isEqualTo(count);
    }
    @Test @Transactional void reservedAddressDoesNotRequireExistingDemoAccount() throws Exception {
        jdbc.update("update tb_usuario set email=? where id=?", "fixture-demo-renomeada@example.test", demo.getId());
        long count = users.count();
        try {
            mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                            .content(mapper.writeValueAsBytes(Map.of("nome", "Tentativa", "email", DemoDataSeeder.DEMO_EMAIL, "senha", "SenhaRegistroFixture123!"))))
                    .andExpect(status().isConflict()).andExpect(jsonPath("$.token").doesNotExist());
            assertThat(users.count()).isEqualTo(count);
        } finally {
            // Termina o rollback da fixture antes da prova de preservação em @AfterEach.
            TestTransaction.flagForRollback();
            TestTransaction.end();
        }
    }
}
