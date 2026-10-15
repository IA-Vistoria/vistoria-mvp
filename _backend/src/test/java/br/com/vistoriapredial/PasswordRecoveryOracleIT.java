package br.com.vistoriapredial;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.annotation.DirtiesContext;
import org.testcontainers.oracle.OracleContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;

@Testcontainers
@SpringBootTest
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class PasswordRecoveryOracleIT {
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

    @Autowired JdbcTemplate jdbc;

    @Test
    void migrationV13CriaHashExpiracaoUsoEAuthVersionNoOracle() {
        assertThat(jdbc.queryForObject("select count(*) from user_tab_columns where table_name='TB_USUARIO' and column_name='AUTH_VERSION'", Integer.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from user_tables where table_name='TB_PASSWORD_RESET_TOKEN'", Integer.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from user_tab_columns where table_name='TB_PASSWORD_RESET_TOKEN' and column_name in ('TOKEN_HASH','EXPIRES_AT','USED_AT','CREATED_AT')", Integer.class)).isEqualTo(4);
        assertThat(jdbc.queryForObject("select count(*) from user_constraints where table_name='TB_PASSWORD_RESET_TOKEN' and constraint_type='R'", Integer.class)).isPositive();
    }
}
