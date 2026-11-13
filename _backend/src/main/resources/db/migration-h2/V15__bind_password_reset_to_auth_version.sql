-- A versão da conta na emissão impede que links irmãos sobrevivam a um reset.
ALTER TABLE tb_password_reset_token ADD issued_auth_version NUMBER(19) DEFAULT 0 NOT NULL;

-- Links antigos não registram a versão de emissão: exigem nova solicitação.
-- Preserva hashes, timestamps, usuário e tokens já consumidos.
UPDATE tb_password_reset_token SET used_at = CURRENT_TIMESTAMP WHERE used_at IS NULL;
