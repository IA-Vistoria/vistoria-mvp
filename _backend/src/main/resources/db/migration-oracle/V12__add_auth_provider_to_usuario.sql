-- Versão Oracle (banco-alvo real) desta migration — sintaxe nativa Oracle.
-- Ver ../h2/V12__add_auth_provider_to_usuario.sql para a versão usada em
-- dev/test local (H2 não entende a cláusula MODIFY nem em MODE=Oracle).
ALTER TABLE tb_usuario
    MODIFY senha NULL;

ALTER TABLE tb_usuario
    ADD auth_provider VARCHAR(20) DEFAULT 'LOCAL' NOT NULL;
