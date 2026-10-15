interface Totais {
  ativas: number;
  agendadas: number;
  concluidas: number;
}

/** Linha sob a saudação do Início, com as mesmas categorias dos filtros (ativas × agendadas). */
export function resumoDaHome({ ativas, agendadas, concluidas }: Totais): string {
  if (ativas > 0 && agendadas > 0) return `${ativas} em andamento · ${agendadas} ${agendadas === 1 ? "agendada" : "agendadas"}.`;
  if (ativas > 0) return `${ativas} ${ativas === 1 ? "vistoria em andamento" : "vistorias em andamento"}.`;
  if (agendadas > 0) return `${agendadas} ${agendadas === 1 ? "vistoria agendada" : "vistorias agendadas"}.`;
  return concluidas > 0 ? "Seus relatórios estão prontos." : "Vamos começar sua primeira vistoria?";
}
