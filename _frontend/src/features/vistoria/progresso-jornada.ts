import { listarApontamentos } from "./apontamentos";
import { leituraDoApontamento } from "./report-export";
import { resumirEvidencias } from "./resumo-evidencias";
import type { VistoriaResponse, VistoriaStatus } from "./types";

export type EtapaJornada = "FOTOGRAFAR" | "ANALISAR" | "VERIFICAR" | "RELATORIO";

/**
 * Progresso da vistoria em contagens e etapa nomeada. Não há percentual "geral": ele misturava
 * etapas de pesos diferentes e chegava a parecer aprovação. Cada número aqui responde a uma pergunta
 * concreta (quantos ambientes têm foto, quantas respostas foram registradas, quantos pontos ficaram
 * sem avaliação) e nenhum deles significa que o imóvel foi aprovado.
 */
export interface ProgressoJornada {
  etapa: EtapaJornada;
  rotuloEtapa: string;
  ambientesTotal: number;
  /** Ambientes com ao menos uma foto de visão geral enviada. */
  ambientesComFoto: number;
  /** Ambientes cuja foto foi analisada e serve de evidência; foto insuficiente não entra. */
  ambientesComFotosAproveitaveis: number;
  fotosEnviadas: number;
  resumo: string;
  pontosParaConferir: number;
  /** Pontos com alguma resposta da pessoa, qualquer que seja ela (inclui "não avaliado"). */
  respostasRegistradas: number;
  confirmados: number;
  contestados: number;
  comContexto: number;
  naoAvaliados: number;
}

const ETAPA_POR_STATUS: Record<VistoriaStatus, { etapa: EtapaJornada; rotulo: string }> = {
  EM_RASCUNHO: { etapa: "FOTOGRAFAR", rotulo: "Fotografar" },
  AGUARDANDO_IA: { etapa: "ANALISAR", rotulo: "Analisar" },
  FALHA_IA: { etapa: "ANALISAR", rotulo: "Analisar" },
  REVISAO_PENDENTE: { etapa: "VERIFICAR", rotulo: "Verificar" },
  RELATORIO_DISPONIVEL: { etapa: "RELATORIO", rotulo: "Relatório pronto" },
};

export function textoAmbientesComFoto(comFoto: number, total: number): string {
  if (total === 0) return "Nenhum ambiente no roteiro";
  return `${comFoto} de ${total} ${total === 1 ? "ambiente" : "ambientes"} com foto`;
}

export function resumirProgressoJornada(vistoria: VistoriaResponse): ProgressoJornada {
  const evidencias = resumirEvidencias(vistoria);
  const ambientesComFoto = evidencias.ambientes.filter((ambiente) => ambiente.geraisEnviadas > 0).length;
  const apontamentos = listarApontamentos(vistoria);
  const leituras = apontamentos.map((apontamento) => leituraDoApontamento(vistoria, apontamento));
  const contar = (leitura: (typeof leituras)[number]) => leituras.filter((item) => item === leitura).length;
  const { etapa, rotulo } = ETAPA_POR_STATUS[vistoria.status];
  return {
    etapa,
    rotuloEtapa: rotulo,
    ambientesTotal: evidencias.total,
    ambientesComFoto,
    ambientesComFotosAproveitaveis: evidencias.comEvidenciaSuficiente,
    fotosEnviadas: vistoria.imagens.length,
    resumo: textoAmbientesComFoto(ambientesComFoto, evidencias.total),
    pontosParaConferir: apontamentos.length,
    respostasRegistradas: apontamentos.filter((apontamento) => apontamento.respondido).length,
    confirmados: contar("CONFIRMADO"),
    contestados: contar("CONTESTADO"),
    comContexto: contar("CONTEXTO"),
    naoAvaliados: contar("NAO_AVALIADO"),
  };
}
