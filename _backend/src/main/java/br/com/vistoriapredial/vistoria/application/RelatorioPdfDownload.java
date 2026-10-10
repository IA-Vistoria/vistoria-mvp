package br.com.vistoriapredial.vistoria.application;

/**
 * Representa o download de um relatório em PDF com seu respectivo hash SHA-256 de integridade.
 */
public record RelatorioPdfDownload(byte[] conteudo, String sha256) {
}
