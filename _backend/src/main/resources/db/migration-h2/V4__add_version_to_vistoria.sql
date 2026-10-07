-- Versão H2 (local/dev/test) — ver ../oracle/V4__add_version_to_vistoria.sql.
ALTER TABLE tb_vistoria
    ADD version BIGINT DEFAULT 0 NOT NULL;
