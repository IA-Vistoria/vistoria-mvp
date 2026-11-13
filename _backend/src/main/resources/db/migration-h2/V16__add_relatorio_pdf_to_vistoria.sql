-- Relatório formalizado imutável: caminho e hash SHA-256 do PDF gerado na formalização
ALTER TABLE tb_vistoria ADD relatorio_pdf_path VARCHAR2(255);
ALTER TABLE tb_vistoria ADD relatorio_pdf_sha256 VARCHAR2(64);
