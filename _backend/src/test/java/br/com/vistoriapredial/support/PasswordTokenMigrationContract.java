package br.com.vistoriapredial.support;

import org.flywaydb.core.Flyway;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;

import javax.sql.DataSource;
import java.sql.Timestamp;
import java.sql.SQLException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

/** Mesmo contrato de upgrade V14 -> V15 nos dois bancos. */
public final class PasswordTokenMigrationContract {
    private PasswordTokenMigrationContract() { }

    public static void verifyUpgrade(DataSource dataSource, String vendor) {
        String[] locations = {"classpath:db/migration", "classpath:db/migration-" + vendor};
        Flyway.configure().dataSource(dataSource).locations(locations).target("14")
                .baselineOnMigrate(true).baselineVersion("0").load().migrate();
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);
        jdbc.update("insert into tb_usuario (nome,email,senha,perfil,created_at,updated_at,version,auth_provider,auth_version) "
                        + "values (?,?,?,'ROLE_CLIENTE',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP,0,'LOCAL',7)",
                "Conta preservada", "tokens-owner@example.test", "hash-senha-preservado");
        Long owner = jdbc.queryForObject("select id from tb_usuario where email='tokens-owner@example.test'", Long.class);
        Timestamp created = Timestamp.valueOf("2026-01-01 12:00:00");
        Timestamp expires = Timestamp.valueOf("2027-01-01 12:00:00");
        Timestamp used = Timestamp.valueOf("2026-01-01 12:05:00");
        String unusedHash = "a".repeat(64);
        String usedHash = "b".repeat(64);
        jdbc.update("insert into tb_password_reset_token (usuario_id,token_hash,created_at,expires_at,used_at) values (?,?,?,?,null)",
                owner, unusedHash, created, expires);
        jdbc.update("insert into tb_password_reset_token (usuario_id,token_hash,created_at,expires_at,used_at) values (?,?,?,?,?)",
                owner, usedHash, created, expires, used);
        Long unusedId = jdbc.queryForObject("select id from tb_password_reset_token where token_hash=?", Long.class, unusedHash);
        Long usedId = jdbc.queryForObject("select id from tb_password_reset_token where token_hash=?", Long.class, usedHash);

        Flyway flyway = Flyway.configure().dataSource(dataSource).locations(locations).target("15").load();
        assertThat(flyway.migrate().migrationsExecuted).isEqualTo(1);
        assertThat(flyway.info().current().getVersion().getVersion()).isEqualTo("15");
        assertThat(flyway.validateWithResult().validationSuccessful).isTrue();
        assertThat(jdbc.queryForObject("select count(*) from tb_password_reset_token", Integer.class)).isEqualTo(2);
        assertThat(jdbc.queryForList("select id from tb_password_reset_token order by id", Long.class))
                .containsExactly(unusedId, usedId);
        assertThat(jdbc.queryForList("select usuario_id from tb_password_reset_token", Long.class)).containsOnly(owner);
        assertThat(jdbc.queryForList("select token_hash from tb_password_reset_token order by id", String.class))
                .containsExactly(unusedHash, usedHash);
        assertThat(jdbc.queryForList("select created_at from tb_password_reset_token", Timestamp.class)).containsOnly(created);
        assertThat(jdbc.queryForList("select expires_at from tb_password_reset_token", Timestamp.class)).containsOnly(expires);
        Timestamp invalidated = jdbc.queryForObject("select used_at from tb_password_reset_token where id=?", Timestamp.class, unusedId);
        assertThat(invalidated).isNotNull();
        assertThat(jdbc.queryForObject("select used_at from tb_password_reset_token where id=?", Timestamp.class, usedId)).isEqualTo(used);
        assertThat(jdbc.queryForList("select issued_auth_version from tb_password_reset_token", Long.class)).containsOnly(0L);
        assertThat(jdbc.queryForObject("select auth_version from tb_usuario where id=?", Long.class, owner)).isEqualTo(7L);
        assertThat(jdbc.queryForObject("select senha from tb_usuario where id=?", String.class, owner)).isEqualTo("hash-senha-preservado");
        assertThat(jdbc.queryForObject("select nome from tb_usuario where id=?", String.class, owner)).isEqualTo("Conta preservada");

        String newHash = "c".repeat(64);
        jdbc.update("insert into tb_password_reset_token (usuario_id,token_hash,created_at,expires_at,issued_auth_version) values (?,?,?,?,?)",
                owner, newHash, created, expires, 7L);
        Throwable violation = catchThrowable(() -> jdbc.update(
                "update tb_password_reset_token set issued_auth_version=null where token_hash=?", newHash));
        assertThat(violation).isInstanceOf(DataAccessException.class);
        assertThat(violation.getCause()).isInstanceOf(SQLException.class);
        assertThat(((SQLException) violation.getCause()).getErrorCode()).isEqualTo(vendor.equals("oracle") ? 1407 : 23502);
        assertThat(flyway.migrate().migrationsExecuted).isZero();
        assertThat(jdbc.queryForObject("select count(*) from tb_password_reset_token", Integer.class)).isEqualTo(3);
        assertThat(jdbc.queryForObject("select used_at from tb_password_reset_token where id=?", Timestamp.class, unusedId)).isEqualTo(invalidated);
        assertThat(jdbc.queryForObject("select used_at from tb_password_reset_token where id=?", Timestamp.class, usedId)).isEqualTo(used);
        assertThat(jdbc.queryForObject("select used_at from tb_password_reset_token where token_hash=?", Timestamp.class, newHash)).isNull();
        assertThat(jdbc.queryForObject("select issued_auth_version from tb_password_reset_token where token_hash=?", Long.class, newHash)).isEqualTo(7L);
    }
}
