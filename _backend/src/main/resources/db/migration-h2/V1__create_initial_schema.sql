-- Versão H2 (local/dev/test) desta migration. Oracle não tem tipo BIGINT
-- nativo (ver ../oracle/V1__create_initial_schema.sql, usa NUMBER(19)) —
-- o Hibernate também validaria o schema diferente por dialeto, então essa
-- migration virou vendor-specific em vez de ficar na pasta comum.
CREATE TABLE tb_usuario (
    id         BIGINT      GENERATED ALWAYS AS IDENTITY,
    nome       VARCHAR(150) NOT NULL,
    email      VARCHAR(255) NOT NULL,
    senha      VARCHAR(255) NOT NULL,
    perfil     VARCHAR(20)  NOT NULL,
    crea       VARCHAR(30),
    created_at TIMESTAMP   NOT NULL,
    updated_at TIMESTAMP   NOT NULL,
    version    BIGINT      NOT NULL,
    CONSTRAINT pk_tb_usuario PRIMARY KEY (id),
    CONSTRAINT uk_tb_usuario_email UNIQUE (email)
);
