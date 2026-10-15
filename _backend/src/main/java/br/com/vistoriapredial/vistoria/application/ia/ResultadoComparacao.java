package br.com.vistoriapredial.vistoria.application.ia;

/**
 * Leitura da IA sobre o par original + detalhe. Nenhum valor equivale a
 * confirmação humana, e NAO_SUSTENTA_INDICIO não prova que o defeito não existe.
 */
public enum ResultadoComparacao {
    REFORCA_INDICIO,
    NAO_SUSTENTA_INDICIO,
    INCONCLUSIVO
}
