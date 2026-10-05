package br.com.vistoriapredial.vistoria.domain;

/**
 * Estado da análise de IA de uma única imagem, independente do status da
 * vistoria inteira. Permite disparar a análise assim que a foto é enviada
 * (durante a captura), em vez de só no envio final da vistoria.
 */
public enum StatusAnaliseImagem {
    PENDENTE,
    PROCESSANDO,
    CONCLUIDA,
    FALHOU
}
