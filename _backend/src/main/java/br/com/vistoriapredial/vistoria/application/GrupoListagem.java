package br.com.vistoriapredial.vistoria.application;

/**
 * Grupo da listagem de vistorias não formalizadas. AGENDADA = rascunho sem fotos
 * com data de vistoria futura; ANDAMENTO = demais não formalizadas. Filtro,
 * ordem e contagem ficam no servidor para não dependerem da primeira página.
 */
public enum GrupoListagem {
    ANDAMENTO,
    AGENDADA
}
