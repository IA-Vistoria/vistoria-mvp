import type { TipoAmbiente } from "./types";

/**
 * Rótulos legíveis dos códigos canônicos de ElementoInspecao do backend (F1-4).
 */
export const ROTULOS_ELEMENTO: Record<string, string> = {
  BOX_VEDACAO: "box e vedação",
  RALO_CAIMENTO: "ralo e caimento do piso",
  REJUNTE_REVESTIMENTO: "rejunte e revestimento",
  LOUCAS_METAIS: "louças e metais",
  BANCADA_CUBA: "bancada e cuba",
  TETO_FORRO: "teto",
  PORTA: "porta",
  PONTOS_AGUA_GAS: "pontos de água e gás",
  TOMADAS_INTERRUPTORES: "tomadas e interruptores",
  PISO_RODAPE: "piso e rodapé",
  JANELA_ESQUADRIA: "janela",
  TANQUE: "tanque",
  PAREDES: "paredes",
  GUARDA_CORPO: "guarda-corpo",
  QUADRO_ELETRICO: "quadro elétrico",
  INTERFONE: "interfone",
  PORTAO: "portão",
};

/**
 * O que costuma ser conferido em cada tipo de ambiente na entrega de chaves. Conteúdo inicial do relatório de
 * melhorias (F1-4), a validar com quem faz vistoria.
 */
export const CHECKLIST_POR_TIPO: Record<TipoAmbiente, string[]> = {
  BANHEIRO: ["box e vedação", "ralo e caimento do piso", "rejunte e revestimento", "louças e metais", "bancada e cuba", "teto", "porta"],
  COZINHA: ["bancada e cuba", "rejunte e revestimento", "pontos de água e gás", "tomadas e interruptores", "piso e rodapé", "teto", "janela"],
  AREA_SERVICO: ["tanque", "pontos de água e gás", "ralo e caimento do piso", "rejunte e revestimento", "tomadas e interruptores", "janela"],
  SALA: ["paredes", "teto", "piso e rodapé", "janela", "porta", "tomadas e interruptores"],
  QUARTO: ["paredes", "teto", "piso e rodapé", "janela", "porta", "tomadas e interruptores"],
  ESCRITORIO: ["paredes", "teto", "piso e rodapé", "janela", "porta", "tomadas e interruptores"],
  VARANDA: ["guarda-corpo", "piso e rodapé", "ralo e caimento do piso", "porta ou janela de acesso", "teto", "tomadas"],
  ENTRADA: ["porta", "piso e rodapé", "paredes", "teto", "quadro elétrico", "interfone"],
  GARAGEM: ["piso", "paredes", "teto", "portão"],
  AREA_EXTERNA: ["paredes", "piso", "ralo e caimento do piso", "portão"],
  OUTRO: ["paredes", "teto", "piso e rodapé", "janela", "porta"],
};

export function textoChecklist(tipo: TipoAmbiente): string {
  const itens = CHECKLIST_POR_TIPO[tipo] ?? CHECKLIST_POR_TIPO.OUTRO;
  return `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
}

/**
 * Retorna o rótulo amigável em português para um código de elemento.
 */
export function rotuloElemento(elemento: string): string {
  const chave = elemento.trim().toUpperCase();
  return ROTULOS_ELEMENTO[chave] ?? elemento.toLowerCase().replace(/_/g, " ");
}

/**
 * Calcula os elementos sugeridos que ainda não foram fotografados, com base
 * na união dos elementos visíveis já identificados nas análises do ambiente.
 */
export function elementosPendentes(
  sugeridos: string[] | undefined,
  visiveis: (string | null | undefined)[]
): string[] {
  if (!sugeridos || sugeridos.length === 0) return [];
  const vistos = new Set(
    visiveis
      .filter((v): v is string => Boolean(v && v.trim()))
      .map((v) => v.trim().toUpperCase())
  );
  return sugeridos.filter((elem) => !vistos.has(elem.trim().toUpperCase()));
}

/**
 * Formata o texto "Falta fotografar: ..." a partir dos elementos pendentes.
 */
export function textoFaltaFotografar(pendentes: string[]): string | null {
  if (!pendentes || pendentes.length === 0) return null;
  const rotulos = pendentes.map(rotuloElemento);
  if (rotulos.length === 1) return `Falta fotografar: ${rotulos[0]}.`;
  return `Falta fotografar: ${rotulos.slice(0, -1).join(", ")} e ${rotulos[rotulos.length - 1]}.`;
}
