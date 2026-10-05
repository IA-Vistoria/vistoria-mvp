ALTER TABLE tb_imagem_vistoria
    ADD COLUMN status_analise VARCHAR(20) NOT NULL DEFAULT 'PENDENTE';

ALTER TABLE tb_imagem_vistoria
    ADD COLUMN analise_json TEXT;
