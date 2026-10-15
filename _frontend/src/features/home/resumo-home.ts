interface Totais {
  ativas: number;
  agendadas: number;
  concluidas: number;
  /** Apontamentos ainda sem resposta nas vistorias em conferência; só quando a lista carregada está completa. */
  pontosParaConferir?: number;
}

/**
 * Linha sob a saudação do Início. Havendo apontamentos a conferir, ela chama para essa ação (é o que trava o
 * relatório); sem isso, resume com as mesmas categorias dos filtros (ativas × agendadas).
 */
export function resumoDaHome({ ativas, agendadas, concluidas, pontosParaConferir = 0 }: Totais): string {
  if (pontosParaConferir > 0) {
    return `Você tem ${pontosParaConferir} ${pontosParaConferir === 1 ? "apontamento" : "apontamentos"} para conferir.`;
  }
  if (ativas > 0 && agendadas > 0) return `${ativas} em andamento · ${agendadas} ${agendadas === 1 ? "agendada" : "agendadas"}.`;
  if (ativas > 0) return `${ativas} ${ativas === 1 ? "vistoria em andamento" : "vistorias em andamento"}.`;
  if (agendadas > 0) return `${agendadas} ${agendadas === 1 ? "vistoria agendada" : "vistorias agendadas"}.`;
  return concluidas > 0 ? "Seus relatórios estão prontos." : "Vamos começar sua primeira vistoria?";
}
