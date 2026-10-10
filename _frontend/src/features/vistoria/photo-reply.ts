import type { ImagemAnaliseResponse, StatusAnaliseImagem } from "./types";

const NEUTRA = "Analisei esta foto.";

/**
 * Bolha da IA logo abaixo de cada foto da captura. O resumo só aparece quando nenhum achado tem confiança
 * baixa, para a conversa não afirmar algo de que a própria IA duvida.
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
  // A resposta conversacional do prompt v3 já segue a regra de só citar problema com confiança MEDIA ou ALTA.
  const conversa = analise?.respostaConversa?.trim();
  if (conversa) return conversa;
  if (analise?.achados.some((achado) => achado.confianca === "BAIXA")) return NEUTRA;
  return analise?.resumoGeral?.trim() || NEUTRA;
}
