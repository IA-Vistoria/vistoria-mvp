package br.com.vistoriapredial.vistoria.application.command;

import br.com.vistoriapredial.vistoria.application.analysis.ReferenciaAchado;

import java.util.UUID;

/**
 * Pedido de foto complementar. A origem é a referência emitida pelo backend; o cliente
 * nunca escolhe caminho de arquivo, proprietário nem categoria da nova foto.
 */
public record RegistrarComplementoCommand(
        Long ambienteId,
        ReferenciaAchado origem,
        Long version,
        UUID solicitacaoId) {
}
