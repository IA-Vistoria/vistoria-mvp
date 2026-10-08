-- Versão H2 (local/dev/test) desta migration — sintaxe nativa do H2.
-- Ver ../oracle/V12__add_auth_provider_to_usuario.sql para o dialeto Oracle
-- real (banco-alvo). H2 não entende a cláusula MODIFY do Oracle mesmo em
-- MODE=Oracle, por isso essa migration precisou virar vendor-specific.
ALTER TABLE tb_usuario
    ALTER COLUMN senha DROP NOT NULL;

ALTER TABLE tb_usuario
    ADD COLUMN auth_provider VARCHAR(20) NOT NULL DEFAULT 'LOCAL';
