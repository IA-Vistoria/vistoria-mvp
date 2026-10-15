-- Complemento fotográfico: segunda foto ligada a um achado de origem.
-- Aditiva: sem backfill, sem alterar fotos, análises ou PDFs existentes.
CREATE TABLE tb_complemento_foto (
    id VARCHAR2(36) NOT NULL,
    solicitacao_id VARCHAR2(36) NOT NULL,
    vistoria_id NUMBER(19) NOT NULL,
    ambiente_id NUMBER(19) NOT NULL,
    imagem_origem_id NUMBER(19) NOT NULL,
    indice_achado INTEGER NOT NULL,
    analise_hash VARCHAR2(64) NOT NULL,
    imagem_detalhe_id NUMBER(19) NOT NULL,
    origem_snapshot CLOB NOT NULL,
    manifestacoes_anteriores CLOB,
    status VARCHAR2(20) NOT NULL,
    resultado_json CLOB,
    data_criacao TIMESTAMP NOT NULL,
    data_conclusao TIMESTAMP,
    tentativas INTEGER DEFAULT 0 NOT NULL,
    tentativa_token VARCHAR2(36),
    fingerprint_upload VARCHAR2(64) NOT NULL,
    dispensado_em TIMESTAMP,
    CONSTRAINT pk_complemento_foto PRIMARY KEY (id),
    CONSTRAINT uq_complemento_solicitacao UNIQUE (vistoria_id, solicitacao_id),
    CONSTRAINT uq_complemento_detalhe UNIQUE (imagem_detalhe_id),
    CONSTRAINT ck_complemento_indice CHECK (indice_achado >= 0),
    CONSTRAINT ck_complemento_tentativas CHECK (tentativas >= 0),
    CONSTRAINT fk_complemento_vistoria FOREIGN KEY (vistoria_id) REFERENCES tb_vistoria(id),
    CONSTRAINT fk_complemento_ambiente FOREIGN KEY (ambiente_id) REFERENCES tb_ambiente_vistoria(id),
    CONSTRAINT fk_complemento_origem FOREIGN KEY (imagem_origem_id) REFERENCES tb_imagem_vistoria(id),
    CONSTRAINT fk_complemento_detalhe FOREIGN KEY (imagem_detalhe_id) REFERENCES tb_imagem_vistoria(id)
);

CREATE INDEX idx_complemento_vistoria ON tb_complemento_foto(vistoria_id, data_criacao);
CREATE INDEX idx_complemento_origem ON tb_complemento_foto(imagem_origem_id, indice_achado);
CREATE INDEX idx_complemento_ambiente ON tb_complemento_foto(ambiente_id);
