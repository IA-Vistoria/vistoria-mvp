package br.com.vistoriapredial.vistoria.web;

import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.annotation.DirtiesContext;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.oracle.OracleContainer;

/** Mesmo contrato HTTP/JPA/Clock nano, agora contra Oracle real descartável. */
@Testcontainers
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class FormalizacaoTimestampOracleIT extends FormalizacaoTimestampIntegrationTest {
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
}
