import type { AchadoIa, DecisaoRevisao, OpcaoRespostaIa } from "./types";

export interface GuidedOption {
  decisao: DecisaoRevisao;
  label: string;
  requiresContext?: boolean;
  contexto?: string;
}

export const OPCAO_NAO_AVALIAR_AGORA: GuidedOption = {
  decisao: "CONTEXTO_ADICIONAL",
  label: "Não consigo avaliar agora",
  contexto: "Não consigo avaliar agora no local.",
};

export const DEFAULT_OPTIONS: GuidedOption[] = [
  { decisao: "CONCORDO", label: "Confirmo", requiresContext: false },
  { decisao: "CONTESTO", label: "Contestar", requiresContext: true },
  { decisao: "CONTEXTO_ADICIONAL", label: "Mais contexto", requiresContext: true },
  OPCAO_NAO_AVALIAR_AGORA,
];

const OPCOES_UMIDADE: GuidedOption[] = [
  { decisao: "CONCORDO", label: "Está úmida", contexto: "Está úmida ao toque." },
  { decisao: "CONTEXTO_ADICIONAL", label: "Só escurecida", contexto: "Está escurecida, mas não úmida ao toque." },
  { decisao: "CONTESTO", label: "Não é mancha", contexto: "Não é uma mancha." },
  { decisao: "CONTESTO", label: "Contestar com motivo", requiresContext: true },
  { decisao: "CONTEXTO_ADICIONAL", label: "Outra observação", requiresContext: true },
  OPCAO_NAO_AVALIAR_AGORA,
];

const OPCOES_FISSURA: GuidedOption[] = [
  { decisao: "CONCORDO", label: "Confirmo, está assim", contexto: "A fissura está como aparece na foto." },
  { decisao: "CONTESTO", label: "É só marca ou sujeira", contexto: "É só uma marca ou sujeira, não uma fissura." },
  { decisao: "CONTEXTO_ADICIONAL", label: "É só na pintura", contexto: "A fissura parece estar só na pintura." },
  { decisao: "CONTESTO", label: "Contestar com motivo", requiresContext: true },
  { decisao: "CONTEXTO_ADICIONAL", label: "Outra observação", requiresContext: true },
  OPCAO_NAO_AVALIAR_AGORA,
];

const TERMOS_UMIDADE = ["umidade", "infiltracao", "mofo", "bolor"];
const TERMOS_FISSURA = ["fissura", "trinca", "rachadura"];

/** A IA escreve o tipo livremente ("Infiltração", "RACHADURA"); a comparação ignora acentos e caixa. */
export function normalizarTipo(tipo: string): string {
  return tipo.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

export function opcoesParaAchado(
  achado: Pick<AchadoIa, "tipo"> & {
    categoriaCodigo?: string | null;
    opcoesResposta?: OpcaoRespostaIa[] | null;
  }
): GuidedOption[] {
  // Rótulos e decisões gerados não têm autoridade sobre a manifestação do usuário.
  if (achado.categoriaCodigo) {
    const cod = achado.categoriaCodigo.toUpperCase();
    if (cod === "UMIDADE_INFILTRACAO" || cod === "MOFO") return OPCOES_UMIDADE;
    if (cod === "FISSURA" || cod === "TRINCA") return OPCOES_FISSURA;
  }
  const tipo = normalizarTipo(achado.tipo);
  if (TERMOS_UMIDADE.some((termo) => tipo.includes(termo))) return OPCOES_UMIDADE;
  if (TERMOS_FISSURA.some((termo) => tipo.includes(termo))) return OPCOES_FISSURA;
  return DEFAULT_OPTIONS;
}

export type LeituraDecisao = "CONFIRMADO" | "CONTESTADO" | "NAO_AVALIADO" | "CONTEXTO" | "PENDENTE";

/**
 * Leitura da decisão persistida para exibição. "Não avaliado" só quando o
 * contexto é exatamente o da opção controlada; outra prosa continua contexto.
 * Não migra nem reinterpreta manifestações antigas.
 */
export function classificarDecisao(decisao: string | null | undefined, contexto: string | null | undefined): LeituraDecisao {
  if (!decisao) return "PENDENTE";
  if (decisao === "CONCORDO" || decisao === "CONFIRMADO" || decisao === "CORRIGIDO") return "CONFIRMADO";
  if (decisao === "CONTESTO" || decisao === "REJEITADO") return "CONTESTADO";
  if (contexto?.trim() === OPCAO_NAO_AVALIAR_AGORA.contexto) return "NAO_AVALIADO";
  return "CONTEXTO";
}

export const ROTULO_LEITURA: Record<LeituraDecisao, string> = {
  CONFIRMADO: "Confirmado",
  CONTESTADO: "Contestado",
  NAO_AVALIADO: "Não avaliado",
  CONTEXTO: "Contexto adicional",
  PENDENTE: "Pendente",
};
