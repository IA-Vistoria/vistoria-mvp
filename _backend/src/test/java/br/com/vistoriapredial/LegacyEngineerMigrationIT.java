package br.com.vistoriapredial;

import br.com.vistoriapredial.support.LegacyEngineerMigrationContract;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.oracle.OracleContainer;

@Testcontainers
class LegacyEngineerMigrationIT {
    @Container
    static final OracleContainer ORACLE = new OracleContainer("gvenzl/oracle-free:23.5-slim-faststart");

    @Test
    void upgradePreservaDadosEArquivaLegadoNoOracle() {
        var dataSource = new DriverManagerDataSource(ORACLE.getJdbcUrl(), ORACLE.getUsername(), ORACLE.getPassword());
        LegacyEngineerMigrationContract.verifyUpgrade(dataSource, "oracle");
    }
}
