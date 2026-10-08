package br.com.vistoriapredial.usuario.web;

import br.com.vistoriapredial.usuario.domain.AuthProviderEnum;
import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:register-contract;MODE=Oracle;DB_CLOSE_DELAY=-1")
@AutoConfigureMockMvc
class RegisterIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired UsuarioRepository users;
    @Autowired PasswordEncoder passwords;

    Map<String, Object> payload() {
        return new HashMap<>(Map.of("nome", "Cliente integrado", "email", UUID.randomUUID() + "@example.test",
                "senha", "SenhaDeTeste123!", "perfil", "ROLE_CLIENTE", "crea", "ignorar-cliente"));
    }

    ResultActions register(Map<String, Object> payload) throws Exception {
        return mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsBytes(payload)));
    }

    @Test
    void persisteClienteComBcryptERetornaJwtUtilizavel() throws Exception {
        var input = payload();
        var response = register(input).andExpect(status().isCreated())
                .andExpect(jsonPath("$.nome").value("Cliente integrado"))
                .andExpect(jsonPath("$.perfil").value("ROLE_CLIENTE"))
                .andExpect(jsonPath("$.tipo").value("Bearer"))
                .andExpect(jsonPath("$.criadoAgora").value(false))
                .andExpect(jsonPath("$.senha").doesNotExist()).andReturn().getResponse();
        var json = mapper.readTree(response.getContentAsString());
        var stored = users.findByEmail((String) input.get("email")).orElseThrow();
        assertThat(stored.getId()).isEqualTo(json.get("usuarioId").longValue());
        assertThat(stored.getNome()).isEqualTo("Cliente integrado");
        assertThat(stored.getPerfil()).isEqualTo(PerfilEnum.ROLE_CLIENTE);
        assertThat(stored.getAuthProvider()).isEqualTo(AuthProviderEnum.LOCAL);
        assertThat(stored.getCrea()).isNull();
        assertThat(stored.getSenha()).startsWith("$2").isNotEqualTo(input.get("senha"));
        assertThat(passwords.matches((String) input.get("senha"), stored.getSenha())).isTrue();
        mvc.perform(get("/api/vistorias/minhas").header("Authorization", "Bearer " + json.get("token").asText()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.content").isEmpty());
    }

    @Test
    void jsonMalformadoRetorna400() throws Exception {
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content("{"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void dadosInvalidosRetornam422ComPonteiro() throws Exception {
        var input = payload(); input.put("senha", "curta");
        register(input).andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errors[0].pointer").value("#/senha"));
        assertThat(users.findByEmail((String) input.get("email"))).isEmpty();
    }

    @Test
    void emailJaCadastradoRetorna409() throws Exception {
        var input = payload(); register(input).andExpect(status().isCreated());
        register(input).andExpect(status().isConflict()).andExpect(jsonPath("$.status").value(409));
    }

    @Test
    void engenheiroSemCreaRetorna400() throws Exception {
        var input = payload(); input.put("perfil", "ROLE_ENGENHEIRO"); input.remove("crea");
        register(input).andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail").value("Engenheiro deve informar o CREA"));
    }

    @Test
    void engenheiroSemConviteRetorna403() throws Exception {
        var input = payload(); input.put("perfil", "ROLE_ENGENHEIRO");
        register(input).andExpect(status().isForbidden()).andExpect(jsonPath("$.status").value(403));
        assertThat(users.findByEmail((String) input.get("email"))).isEmpty();
    }

    @Test
    void engenheiroComConviteECreaPersistePerfilCorreto() throws Exception {
        var input = payload(); input.put("perfil", "ROLE_ENGENHEIRO"); input.put("crea", "CREA-TESTE");
        input.put("codigoConvite", "convite-exclusivo-para-testes");
        register(input).andExpect(status().isCreated()).andExpect(jsonPath("$.perfil").value("ROLE_ENGENHEIRO"));
        var stored = users.findByEmail((String) input.get("email")).orElseThrow();
        assertThat(stored.getPerfil()).isEqualTo(PerfilEnum.ROLE_ENGENHEIRO);
        assertThat(stored.getCrea()).isEqualTo("CREA-TESTE");
    }

    @Test
    void perfilDesconhecidoRetorna400() throws Exception {
        var input = payload(); input.put("perfil", "ROLE_ADMIN");
        register(input).andExpect(status().isBadRequest()).andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void corridaDeEmailCriaUmaContaEDevolveConflitoAosDemais() throws Exception {
        var input = payload();
        int attempts = 6;
        var ready = new CountDownLatch(attempts);
        var start = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(attempts)) {
            var futures = new ArrayList<java.util.concurrent.Future<Integer>>();
            for (int i = 0; i < attempts; i++) {
                futures.add(executor.submit(() -> {
                    ready.countDown();
                    if (!start.await(10, TimeUnit.SECONDS)) throw new IllegalStateException("deadline");
                    return register(input).andReturn().getResponse().getStatus();
                }));
            }
            assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue(); start.countDown();
            var statuses = new ArrayList<Integer>();
            for (var future : futures) statuses.add(future.get(15, TimeUnit.SECONDS));
            assertThat(statuses.stream().filter(s -> s == 201).count()).isEqualTo(1);
            assertThat(statuses.stream().filter(s -> s == 409).count()).isEqualTo(5);
            assertThat(users.findAll().stream().filter(u -> u.getEmail().equals(input.get("email"))).count()).isEqualTo(1);
        }
    }
}
