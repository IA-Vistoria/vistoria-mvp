import { ApiError } from "@/lib/api";

import type { VistoriaStatus } from "./types";

export type EtapaRota = "ambientes" | "captura" | "plano" | "gerando" | "checklist" | "verificacao" | "relatorio";

/**
 * Etapas em que cada status pode ser exibido. Entrada por URL ou restauração
 * fora disso é redirecionada; nenhum redirecionamento submete nada (GET puro).
 * Isto não é autorização: a API continua decidindo o que cada pessoa pode ver.
 */
const ETAPAS_PERMITIDAS: Record<VistoriaStatus, { permitidas: EtapaRota[]; destino: EtapaRota }> = {
  EM_RASCUNHO: { permitidas: ["ambientes", "captura", "plano"], destino: "ambientes" },
  AGUARDANDO_IA: { permitidas: ["gerando"], destino: "gerando" },
  FALHA_IA: { permitidas: ["gerando", "ambientes", "captura", "plano"], destino: "gerando" },
  REVISAO_PENDENTE: { permitidas: ["checklist", "verificacao", "relatorio"], destino: "checklist" },
  RELATORIO_DISPONIVEL: { permitidas: ["relatorio", "checklist", "verificacao"], destino: "relatorio" },
};

/** Rota de destino quando a etapa não combina com o status; null quando pode ficar. */
export function destinoPorEstado(vistoriaId: number, status: VistoriaStatus, etapa: EtapaRota): string | null {
  const regra = ETAPAS_PERMITIDAS[status];
  if (!regra || regra.permitidas.includes(etapa)) return null;
  return `/imovel/${vistoriaId}/${regra.destino}`;
}

export type TipoErroLeitura = "sessao" | "sem_acesso" | "nao_encontrado" | "temporario";

export interface ErroLeituraInfo {
  tipo: TipoErroLeitura;
  titulo: string;
  descricao: string;
  podeTentarDeNovo: boolean;
}

/** 401/403/404 não oferecem tentar de novo; falha temporária ou de rede, sim. */
export function classificarErroLeitura(reason: unknown): ErroLeituraInfo {
  const status = reason instanceof ApiError ? reason.problem.status : undefined;
  if (status === 401) {
    return { tipo: "sessao", titulo: "Sessão expirada", descricao: "Entre novamente para continuar.", podeTentarDeNovo: false };
  }
  if (status === 403) {
    return { tipo: "sem_acesso", titulo: "Sem acesso", descricao: "Esta vistoria não está disponível para a sua conta.", podeTentarDeNovo: false };
  }
  if (status === 404) {
    return { tipo: "nao_encontrado", titulo: "Vistoria não encontrada", descricao: "Ela pode ter sido excluída ou o endereço está incorreto.", podeTentarDeNovo: false };
  }
  return {
    tipo: "temporario",
    titulo: "Não foi possível carregar",
    descricao: reason instanceof ApiError ? reason.problem.detail : "Verifique sua conexão e tente novamente.",
    podeTentarDeNovo: true,
  };
}
