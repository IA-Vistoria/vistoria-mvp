CREATE TABLE tb_ambiente_elemento_dispensado (
    ambiente_id NUMBER(19) NOT NULL,
    elemento VARCHAR(30) NOT NULL,
    CONSTRAINT pk_ambiente_elemento_dispensado PRIMARY KEY (ambiente_id, elemento),
    CONSTRAINT fk_elemento_dispensado_ambiente
        FOREIGN KEY (ambiente_id) REFERENCES tb_ambiente_vistoria(id)
);
