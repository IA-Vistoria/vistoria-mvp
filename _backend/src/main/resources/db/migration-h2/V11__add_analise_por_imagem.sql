ALTER TABLE tb_imagem_vistoria
    ADD status_analise VARCHAR(20) DEFAULT 'PENDENTE' NOT NULL;

ALTER TABLE tb_imagem_vistoria
    ADD analise_json CLOB;
