ALTER TABLE tb_password_reset_token ADD issued_auth_version BIGINT DEFAULT 0 NOT NULL;
UPDATE tb_password_reset_token SET used_at = CURRENT_TIMESTAMP WHERE used_at IS NULL;
