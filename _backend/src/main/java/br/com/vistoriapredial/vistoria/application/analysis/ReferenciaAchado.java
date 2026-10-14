package br.com.vistoriapredial.vistoria.application.analysis;

/**
 * Referência estável a um achado da análise individual de uma foto. O hash
 * impede vincular um complemento a uma análise diferente da que a pessoa viu;
 * não depende do representante escolhido na consolidação.
 */
public record ReferenciaAchado(long imagemId, int indiceAchado, String analiseHash) {
}
