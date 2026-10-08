package br.com.vistoriapredial;

import br.com.vistoriapredial.support.LegacyEngineerMigrationContract;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

class LegacyEngineerMigrationTest {
    @Test
    void upgradePreservaDadosEArquivaLegadoNoH2() {
        var dataSource = new DriverManagerDataSource("jdbc:h2:mem:legacy-upgrade;MODE=Oracle;DB_CLOSE_DELAY=-1", "sa", "");
        LegacyEngineerMigrationContract.verifyUpgrade(dataSource, "h2");
    }
}
