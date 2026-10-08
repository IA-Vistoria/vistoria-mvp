package br.com.vistoriapredial.config.demo;

import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import br.com.vistoriapredial.vistoria.persistence.VistoriaRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"spring.datasource.url=jdbc:h2:mem:demo-contract;MODE=Oracle;DB_CLOSE_DELAY=-1",
        "app.demo.mode=true", "app.demo.password=senha-demo-apenas-teste"})
@AutoConfigureMockMvc
class DemoIntegrationTest {
    static Path uploads;
    @DynamicPropertySource
    static void tempStorage(DynamicPropertyRegistry registry) throws IOException {
        uploads = Files.createTempDirectory("demo-contract-");
        registry.add("storage.upload-dir", () -> uploads.toString());
    }
    @AfterAll
    static void cleanupTempStorage() throws IOException {
        try (var paths = Files.walk(uploads)) {
            for (Path path : paths.sorted(Comparator.reverseOrder()).toList()) Files.delete(path);
        }
    }
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired UsuarioRepository users;
    @Autowired VistoriaRepository inspections;
    @Autowired PasswordEncoder passwords;
    @Autowired DemoDataSeeder seeder;
    @Autowired JdbcTemplate jdbc;

    @Test
    void demoAtivaDevolveClienteEJwtAcessaExemploReal() throws Exception {
        mvc.perform(get("/api/config")).andExpect(status().isOk()).andExpect(jsonPath("$.demoMode").value(true));
        var demo = users.findByEmail(DemoDataSeeder.DEMO_EMAIL).orElseThrow();
        assertThat(demo.getPerfil()).isEqualTo(PerfilEnum.ROLE_CLIENTE);
        assertThat(passwords.matches("senha-demo-apenas-teste", demo.getSenha())).isTrue();
        var response = mvc.perform(post("/api/auth/demo-login")).andExpect(status().isOk())
                .andExpect(jsonPath("$.usuarioId").value(demo.getId()))
                .andExpect(jsonPath("$.nome").value("Conta demo"))
                .andExpect(jsonPath("$.perfil").value("ROLE_CLIENTE"))
                .andExpect(jsonPath("$.tipo").value("Bearer"))
                .andExpect(jsonPath("$.senha").doesNotExist()).andReturn().getResponse();
        var token = mapper.readTree(response.getContentAsString()).get("token").asText();
        mvc.perform(get("/api/vistorias/minhas").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk()).andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].endereco").value("Apto 704 · Ed. Alvorada"));
    }

    @Test
    void demoAtivaTambemPermiteLoginLocalEJwt() throws Exception {
        var response = mvc.perform(post("/api/auth/login").contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(java.util.Map.of("email", DemoDataSeeder.DEMO_EMAIL, "senha", "senha-demo-apenas-teste"))))
                .andExpect(status().isOk()).andReturn().getResponse();
        String token = mapper.readTree(response.getContentAsByteArray()).get("token").asText();
        mvc.perform(get("/api/vistorias/minhas").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk()).andExpect(jsonPath("$.content.length()").value(1));
    }

    @Test
    void seederRepetidoNaoDuplicaContaVistoriaNemFotos() throws Exception {
        var id = users.findByEmail(DemoDataSeeder.DEMO_EMAIL).orElseThrow().getId();
        long usersBefore = users.count();
        long inspectionsBefore = inspections.count();
        long photosBefore = jdbc.queryForObject("select count(*) from tb_imagem_vistoria", Long.class);
        long filesBefore;
        try (var paths = Files.list(uploads)) { filesBefore = paths.count(); }
        seeder.run(new DefaultApplicationArguments());
        seeder.run(new DefaultApplicationArguments());
        assertThat(users.findByEmail(DemoDataSeeder.DEMO_EMAIL).orElseThrow().getId()).isEqualTo(id);
        assertThat(users.count()).isEqualTo(usersBefore);
        assertThat(inspections.count()).isEqualTo(inspectionsBefore);
        assertThat(jdbc.queryForObject("select count(*) from tb_imagem_vistoria", Long.class)).isEqualTo(photosBefore);
        assertThat(photosBefore).isEqualTo(2);
        try (var paths = Files.list(uploads)) { assertThat(paths.count()).isEqualTo(filesBefore); }
        assertThat(filesBefore).isEqualTo(2);
    }

    @Test
    @Transactional
    void demoAtivaSemContaRetorna401SemSucessoFicticio() throws Exception {
        // Só a fixture deste teste muda; rollback restaura a conta e nenhum arquivo é removido.
        jdbc.update("update tb_usuario set email=? where email=?", "demo-ausente@example.test", DemoDataSeeder.DEMO_EMAIL);
        mvc.perform(post("/api/auth/demo-login")).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("Conta demo ainda não disponível."))
                .andExpect(jsonPath("$.token").doesNotExist());
    }
}
