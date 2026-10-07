-- Login com Google: senha deixa de ser obrigatória para contas criadas via provedor externo
ALTER TABLE tb_usuario
    ALTER COLUMN senha DROP NOT NULL;

ALTER TABLE tb_usuario
    ADD COLUMN auth_provider VARCHAR(20) NOT NULL DEFAULT 'LOCAL';
