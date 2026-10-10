package br.com.vistoriapredial.vistoria.persistence;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * Adaptador JDBC para manipular a tabela de arquivo histórico {@code tb_vistoria_legado}
 * (criada na migration V14, sem chave estrangeira e sem entidade JPA).
 */
@Repository
public class VistoriaLegadoRepository {

    private final JdbcTemplate jdbcTemplate;

    public VistoriaLegadoRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public int excluirPorVistoriaId(Long vistoriaId) {
        if (vistoriaId == null) {
            return 0;
        }
        return jdbcTemplate.update("DELETE FROM tb_vistoria_legado WHERE vistoria_id = ?", vistoriaId);
    }
}
