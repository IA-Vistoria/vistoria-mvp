import type { ImagemAnaliseResponse, StatusAnaliseImagem } from "./types";
import { TEXTOS_FOTO, textoSemAchados } from "./conversa-textos";

/**
 * Resposta controlada pela aplicação: o texto livre do modelo não define
 * certeza nem próximo passo. Evidência insuficiente tem precedência.
 */
export function respostaDaFoto(status: StatusAnaliseImagem, analise: ImagemAnaliseResponse | undefined, indiceFoto = 0): string {
  if (status === "PENDENTE" || status === "PROCESSANDO") return TEXTOS_FOTO.analisando;
  if (status === "FALHOU") return TEXTOS_FOTO.falha;
  if (analise?.qualidade === "INSUFICIENTE") return TEXTOS_FOTO.insuficiente;
  if (!analise || analise.qualidade !== "SUFICIENTE") return TEXTOS_FOTO.neutra;
  // O texto livre do provedor não pode definir certeza nem próximo passo do fluxo.
  const confirmaveis = analise.achados.filter((a) => a.confianca === "MEDIA" || a.confianca === "ALTA");
  const incertos = analise.achados.length - confirmaveis.length;
  if (confirmaveis.length > 0) {
    const quantidade = confirmaveis.length;
    return `Há ${quantidade} ${quantidade === 1 ? "apontamento visual" : "apontamentos visuais"} nesta foto para você verificar.`
      + (incertos > 0 ? " Outros sinais ainda precisam de uma foto mais próxima para confirmação." : "");
  }
  if (incertos > 0) return TEXTOS_FOTO.incerta;
  return textoSemAchados(indiceFoto);
}
