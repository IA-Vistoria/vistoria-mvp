package br.com.vistoriapredial.vistoria.application.playbook;

import br.com.vistoriapredial.vistoria.application.review.DecisaoRevisao;

/** Resposta rápida (chip) da verificação: o rótulo é o que o usuário vê, o contexto é o que fica registrado. */
public record OpcaoPlaybook(String rotulo, DecisaoRevisao decisao, String contexto) { }
