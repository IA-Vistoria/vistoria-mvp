-- Arquivo histórico sem API ou entidade: preserva os dados retirados do modelo.
-- O acesso segue restrito ao schema; restauração exige migration corretiva.
CREATE TABLE tb_usuario_legado AS
    SELECT id AS usuario_id, perfil, crea
      FROM tb_usuario
     WHERE perfil = 'ROLE_ENGENHEIRO' OR crea IS NOT NULL;

CREATE TABLE tb_vistoria_legado AS
    SELECT id AS vistoria_id, engenheiro_id, status, parecer_engenheiro
      FROM tb_vistoria
     WHERE engenheiro_id IS NOT NULL OR parecer_engenheiro IS NOT NULL
        OR status IN ('AGUARDANDO_ENGENHEIRO', 'DEVOLVIDA_CLIENTE', 'CONCLUIDA');

UPDATE tb_usuario SET perfil = 'ROLE_CLIENTE' WHERE perfil = 'ROLE_ENGENHEIRO';
UPDATE tb_vistoria SET status = 'REVISAO_PENDENTE'
 WHERE status IN ('AGUARDANDO_ENGENHEIRO', 'DEVOLVIDA_CLIENTE');
UPDATE tb_vistoria SET status = 'RELATORIO_DISPONIVEL' WHERE status = 'CONCLUIDA';

ALTER TABLE tb_vistoria DROP CONSTRAINT fk_vistoria_engenheiro;
ALTER TABLE tb_vistoria DROP COLUMN engenheiro_id;
ALTER TABLE tb_vistoria DROP COLUMN parecer_engenheiro;
ALTER TABLE tb_usuario DROP COLUMN crea;
