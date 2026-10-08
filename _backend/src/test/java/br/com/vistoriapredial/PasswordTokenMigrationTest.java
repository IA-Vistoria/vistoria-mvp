package br.com.vistoriapredial;

import br.com.vistoriapredial.support.PasswordTokenMigrationContract;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

class PasswordTokenMigrationTest {
    @Test
    void upgradeV15InvalidaLinksLegadosPreservandoRegistrosNoH2() {
        var dataSource = new DriverManagerDataSource("jdbc:h2:mem:token-version-upgrade;MODE=Oracle;DB_CLOSE_DELAY=-1", "sa", "");
        PasswordTokenMigrationContract.verifyUpgrade(dataSource, "h2");
    }
}
