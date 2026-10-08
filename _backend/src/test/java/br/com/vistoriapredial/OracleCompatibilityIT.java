package br.com.vistoriapredial;

import br.com.vistoriapredial.usuario.domain.PerfilEnum;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import br.com.vistoriapredial.vistoria.domain.Vistoria;
import br.com.vistoriapredial.vistoria.domain.VistoriaStatus;
import br.com.vistoriapredial.vistoria.persistence.VistoriaRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.oracle.OracleContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDateTime;
import java.util.List;

@Testcontainers
@SpringBootTest
class OracleCompatibilityIT {

    @Container
    static final OracleContainer ORACLE = new OracleContainer("gvenzl/oracle-free:23.5-slim-faststart");

    @DynamicPropertySource
    static void oracleProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", ORACLE::getJdbcUrl);
        registry.add("spring.datasource.username", ORACLE::getUsername);
        registry.add("spring.datasource.password", ORACLE::getPassword);
        registry.add("spring.datasource.driver-class-name", () -> "oracle.jdbc.OracleDriver");
        registry.add("spring.jpa.database-platform", () -> "org.hibernate.dialect.OracleDialect");
        registry.add("spring.flyway.locations", () -> "classpath:db/migration,classpath:db/migration-oracle");
    }

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Autowired
    private VistoriaRepository vistoriaRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void persistsIdentityAndReadsCloBackAgainstOracle() {
        String laudo = "pré-laudo Oracle ".repeat(400);
        Usuario usuario = usuarioRepository.saveAndFlush(
                new Usuario("Cliente Oracle", "oracle-it@example.com", "hash", PerfilEnum.ROLE_CLIENTE, null));
        Vistoria vistoria = new Vistoria(usuario, null, VistoriaStatus.EM_RASCUNHO, laudo, null,
                List.of(), LocalDateTime.now(), null);
        vistoria.setEndereco("Rua Oracle, 21");

        assertThat(usuario.getId()).isPositive();
        Vistoria persisted = vistoriaRepository.saveAndFlush(vistoria);
        assertThat(persisted.getId()).isPositive();
        assertThat(persisted.getVersion()).isZero();
        assertThat(vistoriaRepository.findById(persisted.getId())).get()
                .extracting(Vistoria::getPreLaudoIa)
                .isEqualTo(laudo);
        assertThat(vistoriaRepository.findByCliente(usuario, org.springframework.data.domain.PageRequest.of(0, 10)))
                .singleElement()
                .extracting(Vistoria::getEndereco)
                .isEqualTo("Rua Oracle, 21");

        persisted.setPreLaudoIa(laudo + "atualizado");
        Vistoria updated = vistoriaRepository.saveAndFlush(persisted);
        assertThat(updated.getVersion()).isEqualTo(1L);
    }

    @Test
    void enforcesUniqueEmailConstraintInOracle() {
        usuarioRepository.saveAndFlush(
                new Usuario("Primeiro", "unico-oracle@example.com", "hash", PerfilEnum.ROLE_CLIENTE, null));

        assertThatThrownBy(() -> usuarioRepository.saveAndFlush(
                new Usuario("Segundo", "unico-oracle@example.com", "hash", PerfilEnum.ROLE_CLIENTE, null)))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void enforcesForeignKeyConstraintInOracle() {
        assertThatThrownBy(() -> jdbcTemplate.update(
                "insert into tb_vistoria (cliente_id, status, roteiro_revisao, data_criacao, version) "
                        + "values (999999999, 'EM_RASCUNHO', 0, SYSTIMESTAMP, 0)"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
