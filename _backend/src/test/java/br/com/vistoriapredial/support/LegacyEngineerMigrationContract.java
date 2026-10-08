package br.com.vistoriapredial.support;

import org.flywaydb.core.Flyway;
import org.springframework.jdbc.core.JdbcTemplate;

import javax.sql.DataSource;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** Prova de upgrade com dados reais em H2 e Oracle, sem reescrever migrations aplicadas. */
public final class LegacyEngineerMigrationContract {
    private LegacyEngineerMigrationContract() { }

    public static void verifyUpgrade(DataSource dataSource, String vendor) {
        String[] locations = {"classpath:db/migration", "classpath:db/migration-" + vendor};
        Flyway.configure().dataSource(dataSource).locations(locations).target("13")
                .baselineOnMigrate(true).baselineVersion("0").load().migrate();
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);
        jdbc.update("insert into tb_usuario (nome,email,senha,perfil,crea,created_at,updated_at,version,auth_provider,auth_version) "
                        + "values (?,?,?,?,?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP,0,'LOCAL',0)",
                "Conta legada", "legacy@example.test", "hash-preservado", "ROLE_ENGENHEIRO", "CREA-historico");
        Long userId = jdbc.queryForObject("select id from tb_usuario where email='legacy@example.test'", Long.class);
        String parecer = "Parecer histórico com acentuação. ".repeat(300);
        String analysis = "Análise original. ".repeat(300);
        for (String status : List.of("AGUARDANDO_ENGENHEIRO", "DEVOLVIDA_CLIENTE", "CONCLUIDA", "EM_RASCUNHO")) {
            jdbc.update("insert into tb_vistoria (cliente_id,engenheiro_id,status,pre_laudo_ia,parecer_engenheiro,data_criacao,version,roteiro_revisao) "
                            + "values (?,?,?,?,?,CURRENT_TIMESTAMP,0,0)",
                    userId, userId, status, analysis, parecer);
        }
        Long inspectionId = jdbc.queryForObject("select min(id) from tb_vistoria", Long.class);
        jdbc.update("insert into tb_imagem_vistoria (vistoria_id,url,protocolo_item,data_upload) values (?,?,?,CURRENT_TIMESTAMP)",
                inspectionId, "foto-preservada.jpg", "PAREDE");

        Flyway flyway = Flyway.configure().dataSource(dataSource).locations(locations).target("14").load();
        assertThat(flyway.migrate().migrationsExecuted).isEqualTo(1);
        assertThat(flyway.info().current().getVersion().getVersion()).isEqualTo("14");
        assertThat(flyway.validateWithResult().validationSuccessful).isTrue();
        assertThat(jdbc.queryForObject("select perfil from tb_usuario where id=?", String.class, userId)).isEqualTo("ROLE_CLIENTE");
        assertThat(jdbc.queryForObject("select senha from tb_usuario where id=?", String.class, userId)).isEqualTo("hash-preservado");
        assertThat(jdbc.queryForList("select status from tb_vistoria order by id", String.class))
                .containsExactly("REVISAO_PENDENTE", "REVISAO_PENDENTE", "RELATORIO_DISPONIVEL", "EM_RASCUNHO");
        assertThat(jdbc.queryForList("select cliente_id from tb_vistoria", Long.class)).containsOnly(userId);
        assertThat(jdbc.queryForList("select pre_laudo_ia from tb_vistoria", String.class)).containsOnly(analysis);
        assertThat(jdbc.queryForObject("select url from tb_imagem_vistoria where vistoria_id=?", String.class, inspectionId))
                .isEqualTo("foto-preservada.jpg");
        assertThat(jdbc.queryForObject("select crea from tb_usuario_legado where usuario_id=?", String.class, userId))
                .isEqualTo("CREA-historico");
        assertThat(jdbc.queryForObject("select perfil from tb_usuario_legado where usuario_id=?", String.class, userId))
                .isEqualTo("ROLE_ENGENHEIRO");
        assertThat(jdbc.queryForList("select status from tb_vistoria_legado order by vistoria_id", String.class))
                .containsExactly("AGUARDANDO_ENGENHEIRO", "DEVOLVIDA_CLIENTE", "CONCLUIDA", "EM_RASCUNHO");
        assertThat(jdbc.queryForList("select parecer_engenheiro from tb_vistoria_legado", String.class)).containsOnly(parecer);
        assertThat(jdbc.queryForList("select engenheiro_id from tb_vistoria_legado", Long.class)).containsOnly(userId);
        List<String> inspectionColumns = jdbc.query("select * from tb_vistoria where 1=0", result -> {
            var metadata = result.getMetaData();
            var columns = new java.util.ArrayList<String>();
            for (int i = 1; i <= metadata.getColumnCount(); i++) columns.add(metadata.getColumnName(i).toUpperCase());
            return columns;
        });
        assertThat(inspectionColumns).doesNotContain("ENGENHEIRO_ID", "PARECER_ENGENHEIRO");
        Integer userColumns = jdbc.query("select * from tb_usuario where 1=0", result -> {
            var metadata = result.getMetaData();
            for (int i = 1; i <= metadata.getColumnCount(); i++) {
                if (metadata.getColumnName(i).equalsIgnoreCase("crea")) return 1;
            }
            return 0;
        });
        assertThat(userColumns).isZero();
        assertThat(flyway.migrate().migrationsExecuted).isZero();
        assertThat(jdbc.queryForObject("select count(*) from tb_vistoria_legado", Integer.class)).isEqualTo(4);
    }
}
