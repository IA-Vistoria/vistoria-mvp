ALTER TABLE tb_ambiente_vistoria
    DROP CONSTRAINT uq_ambiente_vistoria_ordem;

ALTER TABLE tb_ambiente_vistoria
    DROP CONSTRAINT uq_ambiente_vistoria_nome;

ALTER TABLE tb_vistoria
    ADD roteiro_revisao INTEGER DEFAULT 0 NOT NULL;
