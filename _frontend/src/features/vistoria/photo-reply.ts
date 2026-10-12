import type { ImagemAnaliseResponse, StatusAnaliseImagem } from "./types";

const NEUTRA = "Analisei esta foto.";

/**
 * Resposta controlada pela aplicação: o texto livre do modelo não define
 * certeza nem próximo passo. Evidência insuficiente tem precedência.
 */
export function respostaDaFoto(status: StatusAnaliseImagem, analise: ImagemAnaliseResponse | undefined): string {
  if (status === "PENDENTE" || status === "PROCESSANDO") return "Estou analisando esta foto…";
  if (status === "FALHOU") return "Não consegui analisar esta foto agora.";
  if (analise?.qualidade === "INSUFICIENTE") {
    const orientacao = analise.orientacaoNovaCaptura?.trim();
    return orientacao
      ? `Essa ficou difícil de analisar: ${orientacao}`
      : "Essa ficou difícil de analisar. Tente de novo com mais luz e enquadrando a área inteira.";
  }
  if (!analise || analise.qualidade !== "SUFICIENTE") return NEUTRA;
  // O texto livre do provedor não pode definir certeza nem próximo passo do fluxo.
  const confirmaveis = analise.achados.filter((a) => a.confianca === "MEDIA" || a.confianca === "ALTA");
  const incertos = analise.achados.length - confirmaveis.length;
  if (confirmaveis.length > 0) {
    const quantidade = confirmaveis.length;
    return `Há ${quantidade} ${quantidade === 1 ? "apontamento visual" : "apontamentos visuais"} nesta foto para você verificar.`
      + (incertos > 0 ? " Outros sinais ainda precisam de uma foto mais próxima para confirmação." : "");
  }
  if (incertos > 0) return "Há sinais incertos nesta foto. Envie uma foto mais próxima e bem iluminada para confirmar.";
  return "Não identifiquei sinais de problemas na área visível desta foto. Isso não avalia o ambiente inteiro.";
}
