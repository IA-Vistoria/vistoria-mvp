package br.com.vistoriapredial.vistoria.application.playbook;

import br.com.vistoriapredial.vistoria.domain.ElementoInspecao;
import br.com.vistoriapredial.vistoria.domain.TipoDefeito;

import java.util.List;

/**
 * Conhecimento curado de como conferir um defeito no local. {@code defeito} e {@code elemento} nulos significam
 * "qualquer": a entrada específica (defeito + elemento) vence a do defeito, que vence a global.
 * Textos aceitam {@code {ambiente}}, {@code {elemento}} e {@code {em_elemento}} (ver {@link PlaybookVerificacao#resolverTexto}).
 */
public record EntradaPlaybook(
        TipoDefeito defeito,
        ElementoInspecao elemento,
        String pergunta,
        String comoConferir,
        List<OpcaoPlaybook> opcoes,
        String pedido,
        String porQueImporta
) { }
