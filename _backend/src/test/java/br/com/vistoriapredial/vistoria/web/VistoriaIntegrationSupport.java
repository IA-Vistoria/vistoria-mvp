package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.config.security.JwtService;
import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import br.com.vistoriapredial.vistoria.persistence.VistoriaRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

abstract class VistoriaIntegrationSupport {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired UsuarioRepository users;
    @Autowired VistoriaRepository inspections;
    @Autowired JwtService jwt;
    @Autowired PlatformTransactionManager transactions;

    Usuario user() { return user(PerfilEnum.ROLE_CLIENTE); }
    Usuario user(PerfilEnum role) {
        return users.saveAndFlush(new Usuario("Cliente fixture", UUID.randomUUID() + "@example.test",
                "hash-fixture", role, null));
    }
    String bearer(Usuario user) {
        return "Bearer " + jwt.generateToken(user.getEmail(), user.getId(), user.getPerfil().name());
    }
    Map<String, Object> payload() {
        return Map.of("endereco", "Rua da fixture, 123", "tipoImovel", "APARTAMENTO",
                "ambientes", List.of(Map.of("tipo", "SALA", "nome", "Sala"), Map.of("tipo", "COZINHA", "nome", "Cozinha")));
    }
    ResultActions create(Usuario user, Object input) throws Exception {
        return mvc.perform(post("/api/vistorias").header("Authorization", bearer(user))
                .contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsBytes(input)));
    }
    JsonNode create(Usuario user) throws Exception {
        return json(create(user, payload()).andExpect(status().isCreated()));
    }
    ResultActions read(Usuario user, long id) throws Exception {
        return mvc.perform(get("/api/vistorias/" + id).header("Authorization", bearer(user)));
    }
    JsonNode json(ResultActions result) throws Exception {
        return mapper.readTree(result.andReturn().getResponse().getContentAsByteArray());
    }
    void mutate(long id, java.util.function.Consumer<br.com.vistoriapredial.vistoria.domain.Vistoria> change) {
        new TransactionTemplate(transactions).executeWithoutResult(tx -> {
            var vistoria = inspections.findById(id).orElseThrow();
            change.accept(vistoria);
            inspections.saveAndFlush(vistoria);
        });
    }
}
