import type { TipoAmbiente } from "./types";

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
