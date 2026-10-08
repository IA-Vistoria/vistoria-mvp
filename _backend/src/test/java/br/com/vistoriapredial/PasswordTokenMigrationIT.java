package br.com.vistoriapredial;

import br.com.vistoriapredial.support.PasswordTokenMigrationContract;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.oracle.OracleContainer;

@Testcontainers
class PasswordTokenMigrationIT {
    @Container
    static final OracleContainer ORACLE = new OracleContainer("gvenzl/oracle-free:23.5-slim-faststart");

    @Test
    void upgradeV15InvalidaLinksLegadosPreservandoRegistrosNoOracle() {
        var dataSource = new DriverManagerDataSource(ORACLE.getJdbcUrl(), ORACLE.getUsername(), ORACLE.getPassword());
        PasswordTokenMigrationContract.verifyUpgrade(dataSource, "oracle");
    }
}
