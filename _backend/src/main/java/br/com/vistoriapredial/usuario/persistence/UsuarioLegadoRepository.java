package br.com.vistoriapredial.usuario.persistence;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * Adaptador JDBC para manipular a tabela de arquivo histórico {@code tb_usuario_legado}
 * (criada na migration V14, sem chave estrangeira e sem entidade JPA).
 */
@Repository
public class UsuarioLegadoRepository {

    private final JdbcTemplate jdbcTemplate;

    public UsuarioLegadoRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public int excluirPorUsuarioId(Long usuarioId) {
        if (usuarioId == null) {
            return 0;
        }
        return jdbcTemplate.update("DELETE FROM tb_usuario_legado WHERE usuario_id = ?", usuarioId);
    }
}
