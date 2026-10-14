package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.config.demo.DemoDataSeeder;
import br.com.vistoriapredial.storage.StorageService;
import br.com.vistoriapredial.usuario.domain.PasswordResetToken;
import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.usuario.persistence.PasswordResetTokenRepository;
import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
                "spring.datasource.url=jdbc:h2:mem:exclusao-conta;MODE=Oracle;DB_CLOSE_DELAY=-1",
                "app.demo.mode=true"
        })
@AutoConfigureMockMvc
class ExclusaoContaIntegrationTest extends FotosIntegrationSupport {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private StorageService storageService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private PasswordResetTokenRepository passwordResetTokens;

    private Usuario userComSenha(String senha) {
        return users.saveAndFlush(new Usuario(
                "Cliente fixture",
                UUID.randomUUID() + "@example.test",
                passwordEncoder.encode(senha),
                PerfilEnum.ROLE_CLIENTE
        ));
    }

    @Test
    void excluiContaComVistoriasFotosPdfETokenDeRecuperacaoSemAfetarOutroUsuario() throws Exception {
        var owner = userComSenha("senha123");
        var outro = userComSenha("senhaOutro");

        // Vistoria 1 do owner: rascunho com foto
        var v1 = create(owner);
        long v1Id = v1.get("id").longValue();
        long ambienteId = v1.get("ambientes").get(0).get("id").longValue();
        upload(owner, v1Id, ambienteId, "VISAO_GERAL", "foto-owner.jpg", "image/jpeg", picture("image/jpeg"));
        finishAsyncBeforeCleanup();

        // Vistoria 2 do owner: formalizada com PDF
        var v2 = create(owner);
        long v2Id = v2.get("id").longValue();
        var pdfPath = storageService.storeBytes(new byte[]{1, 2, 3}, "relatorio-" + v2Id + "-owner.pdf");
        mutate(v2Id, stored -> {
            stored.setStatus(VistoriaStatus.RELATORIO_DISPONIVEL);
            stored.registrarRelatorioFormalizado(pdfPath, "fake-hash-pdf");
        });

        // Token de recuperação do owner
        passwordResetTokens.save(new PasswordResetToken(owner, "hash-token-owner-123", LocalDateTime.now().plusHours(1), LocalDateTime.now()));

        // Registros legados do owner
        jdbcTemplate.update("INSERT INTO tb_vistoria_legado (vistoria_id, status) VALUES (?, ?)", v1Id, "DEVOLVIDA_CLIENTE");
        jdbcTemplate.update("INSERT INTO tb_usuario_legado (usuario_id, crea) VALUES (?, ?)", owner.getId(), "123456");

        // Vistoria e registros do outro usuário
        var vOutro = create(outro);
        long vOutroId = vOutro.get("id").longValue();
        long outroAmbienteId = vOutro.get("ambientes").get(0).get("id").longValue();
        upload(outro, vOutroId, outroAmbienteId, "VISAO_GERAL", "foto-outro.jpg", "image/jpeg", picture("image/jpeg"));
        finishAsyncBeforeCleanup();
        jdbcTemplate.update("INSERT INTO tb_usuario_legado (usuario_id, crea) VALUES (?, ?)", outro.getId(), "999999");

        // Executa exclusão da conta do owner
        String json = mapper.writeValueAsString(Map.of(
                "confirmacao", "EXCLUIR",
                "senhaAtual", "senha123"
        ));

        mvc.perform(delete("/api/usuarios/me")
                        .header("Authorization", bearer(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().isNoContent());

        // Validações do owner: tudo foi apagado
        assertThat(users.findById(owner.getId())).isEmpty();
        assertThat(inspections.findById(v1Id)).isEmpty();
        assertThat(inspections.findById(v2Id)).isEmpty();
        assertThat(passwordResetTokens.findAll().stream().anyMatch(t -> t.getUsuario().getId().equals(owner.getId()))).isFalse();
        assertThat(jdbcTemplate.queryForObject("SELECT count(*) FROM tb_vistoria_legado WHERE vistoria_id = ?", Integer.class, v1Id)).isEqualTo(0);
        assertThat(jdbcTemplate.queryForObject("SELECT count(*) FROM tb_usuario_legado WHERE usuario_id = ?", Integer.class, owner.getId())).isEqualTo(0);

        // Validações do outro usuário: intacto
        assertThat(users.findById(outro.getId())).isPresent();
        assertThat(inspections.findById(vOutroId)).isPresent();
        assertThat(jdbcTemplate.queryForObject("SELECT count(*) FROM tb_usuario_legado WHERE usuario_id = ?", Integer.class, outro.getId())).isEqualTo(1);
    }

    @Test
    void excluirContaComSenhaIncorretaRetorna422() throws Exception {
        var owner = userComSenha("senhaCorreta");

        mvc.perform(delete("/api/usuarios/me")
                        .header("Authorization", bearer(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of(
                                "confirmacao", "EXCLUIR",
                                "senhaAtual", "senhaErrada123"
                        ))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errors[0].pointer").value("#/senhaAtual"))
                .andExpect(jsonPath("$.errors[0].detail").value("Senha atual incorreta."));

        assertThat(users.findById(owner.getId())).isPresent();
    }

    @Test
    void excluirContaComConfirmacaoInvalidaRetorna422() throws Exception {
        var owner = userComSenha("senha123");

        mvc.perform(delete("/api/usuarios/me")
                        .header("Authorization", bearer(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of(
                                "confirmacao", "NAO",
                                "senhaAtual", "senha123"
                        ))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errors[0].pointer").value("#/confirmacao"))
                .andExpect(jsonPath("$.errors[0].detail").value("Digite EXCLUIR para confirmar."));

        assertThat(users.findById(owner.getId())).isPresent();
    }

    @Test
    void excluirContaComVistoriaEmAguardandoIaRetorna409() throws Exception {
        var owner = userComSenha("senha123");
        var v = create(owner);
        long id = v.get("id").longValue();

        mutate(id, stored -> stored.setStatus(VistoriaStatus.AGUARDANDO_IA));

        mvc.perform(delete("/api/usuarios/me")
                        .header("Authorization", bearer(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of(
                                "confirmacao", "EXCLUIR",
                                "senhaAtual", "senha123"
                        ))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("Aguarde a análise terminar para excluir a conta."));

        assertThat(users.findById(owner.getId())).isPresent();
    }

    @Test
    void excluirContaDemoRetorna409() throws Exception {
        Usuario demo = users.findByEmail(DemoDataSeeder.DEMO_EMAIL).orElseGet(() ->
                users.saveAndFlush(new Usuario(
                        "Demo User",
                        DemoDataSeeder.DEMO_EMAIL,
                        passwordEncoder.encode("demo123"),
                        PerfilEnum.ROLE_CLIENTE
                )));

        mvc.perform(delete("/api/usuarios/me")
                        .header("Authorization", bearer(demo))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of(
                                "confirmacao", "EXCLUIR",
                                "senhaAtual", "demo123"
                        ))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("Conta demo não pode ser excluída."));
    }

    @Test
    void excluirContaGoogleSemSenhaExcluiComSucesso() throws Exception {
        Usuario googleUser = users.saveAndFlush(Usuario.criarViaGoogle("Google User", UUID.randomUUID() + "@example.test"));

        mvc.perform(delete("/api/usuarios/me")
                        .header("Authorization", bearer(googleUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of(
                                "confirmacao", "EXCLUIR"
                        ))))
                .andExpect(status().isNoContent());

        assertThat(users.findById(googleUser.getId())).isEmpty();
    }

    @Test
    void excluirContaRemoveComplementosAntesDasFotos() throws Exception {
        var owner = userComSenha("senha123");
        var v = create(owner);
        long id = v.get("id").longValue();
        long ambienteId = v.get("ambientes").get(0).get("id").longValue();
        upload(owner, id, ambienteId, "VISAO_GERAL", "origem.jpg", "image/jpeg", picture("image/jpeg"));
        upload(owner, id, ambienteId, "DETALHE", "detalhe.png", "image/png", picture("image/png"));
        finishAsyncBeforeCleanup();
        var fotos = mapper.readTree(httpGet(owner, "/api/vistorias/" + id).body()).get("imagens");
        var complemento = seedComplemento(id, fotos.get(0).get("id").longValue(), fotos.get(1).get("id").longValue());

        mvc.perform(delete("/api/usuarios/me")
                        .header("Authorization", bearer(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(Map.of("confirmacao", "EXCLUIR", "senhaAtual", "senha123"))))
                .andExpect(status().isNoContent());

        assertThat(complementoRepository.findById(complemento.toString())).isEmpty();
        assertThat(inspections.findById(id)).isEmpty();
        assertThat(users.findById(owner.getId())).isEmpty();
    }
}
