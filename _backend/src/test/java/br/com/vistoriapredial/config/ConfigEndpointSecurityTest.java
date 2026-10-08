package br.com.vistoriapredial.config;

import br.com.vistoriapredial.config.security.JwtService;
import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;

import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * GET /api/config precisa continuar público mesmo sem token — é consultado
 * pela tela de login, antes de qualquer autenticação, pra decidir se mostra
 * o botão "Entrar como demo".
 */
@SpringBootTest
@AutoConfigureMockMvc
class ConfigEndpointSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Test
    void deveExporConfigSemAutenticacao() throws Exception {
        mockMvc.perform(get("/api/config"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.demoMode").value(false));
    }

    @Test
    void deveProtegerHealthDaIaSemAutenticacao() throws Exception {
        mockMvc.perform(get("/api/health/ia"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void semBeanDeHealthNaoDeveCriarRotaMesmoComJwtValido() throws Exception {
        Usuario usuario = usuarioRepository.saveAndFlush(new Usuario(
                "Health fixture", UUID.randomUUID() + "@example.test", "hash-fixture", PerfilEnum.ROLE_CLIENTE, null));
        String token = jwtService.generateToken(usuario.getEmail(), usuario.getId(), usuario.getPerfil().name());

        mockMvc.perform(get("/api/health/ia")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isNotFound());
    }
}
