-- Migração inicial: estrutura de tabelas do sistema de vistoria predial
-- Dialeto Oracle (banco-alvo real: Autonomous Database). H2 local/test roda
-- em MODE=Oracle (ver application.properties) pra aceitar a mesma sintaxe.

CREATE TABLE tb_usuario (
    id         NUMBER(19)   GENERATED ALWAYS AS IDENTITY,
    nome       VARCHAR(150) NOT NULL,
    email      VARCHAR(255) NOT NULL,
    senha      VARCHAR(255) NOT NULL,
    perfil     VARCHAR(20)  NOT NULL,
    crea       VARCHAR(30),
    created_at TIMESTAMP   NOT NULL,
    updated_at TIMESTAMP   NOT NULL,
    version    NUMBER(19)  NOT NULL,
    CONSTRAINT pk_tb_usuario PRIMARY KEY (id),
    CONSTRAINT uk_tb_usuario_email UNIQUE (email)
);
