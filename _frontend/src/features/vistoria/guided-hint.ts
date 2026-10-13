import type { AchadoAnaliseImagem, ImagemAnaliseResponse } from "./types";

const ORDEM_GRAVIDADE: Record<string, number> = { CRITICA: 3, ALTA: 2, MEDIA: 1, BAIXA: 0 };
const CONFIANCA_SUFICIENTE = new Set(["MEDIA", "ALTA"]);

/**
 * Escolhe, entre os achados de um conjunto de imagens já analisadas, qual
 * deve guiar a instrução da próxima etapa de captura. Só considera achados
 * com confiança MEDIA/ALTA — evita personalizar com base numa leitura
 * incerta da IA (ver docs/spec/vini/captura-guiada-personalizada/design.md,
 * Decisão 5: risco de alucinação em cascata). Em empate de gravidade,
 * prevalece o achado que aparece primeiro (menor índice).
 */
export function escolherAchadoGuia(
  analises: ImagemAnaliseResponse[],
): AchadoAnaliseImagem | null {
  const relevantes = analises
    .filter((analise) => analise.qualidade === "SUFICIENTE")
    .flatMap((analise) => analise.achados)
    .filter((achado) => achado.confianca != null && CONFIANCA_SUFICIENTE.has(achado.confianca));

  if (relevantes.length === 0) {
    return null;
  }

  return relevantes.reduce((melhor, atual) =>
    gravidadeDe(atual) > gravidadeDe(melhor) ? atual : melhor,
  );
}

function gravidadeDe(achado: AchadoAnaliseImagem): number {
  return achado.gravidade ? ORDEM_GRAVIDADE[achado.gravidade] ?? -1 : -1;
}
