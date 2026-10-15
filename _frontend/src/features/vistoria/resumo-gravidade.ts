import { severityVariant } from "./severity";
import type { GravidadeAchado } from "./types";

export interface ContagemGravidade {
  atencao: number;
  checar: number;
  leve: number;
  total: number;
}

/** Contagem pelas mesmas faixas dos selos (Atenção, Checar, Leve), sem reclassificar nada. */
export function contarPorGravidade(itens: ReadonlyArray<{ gravidade: GravidadeAchado | null }>): ContagemGravidade {
  const contagem: ContagemGravidade = { atencao: 0, checar: 0, leve: 0, total: 0 };
  for (const { gravidade } of itens) {
    const variante = severityVariant(gravidade);
    if (variante === "bad") contagem.atencao += 1;
    else if (variante === "warn") contagem.checar += 1;
    else contagem.leve += 1;
    contagem.total += 1;
  }
  return contagem;
}

type Faixa = "atencao" | "checar" | "leve";

const PREDICADO: Record<Faixa, { um: string; varios: string }> = {
  atencao: { um: "pede atenção", varios: "pedem atenção" },
  checar: { um: "é para checar", varios: "são para checar" },
  leve: { um: "é leve", varios: "são leves" },
};

function predicado(faixa: Faixa, n: number): string {
  return n === 1 ? PREDICADO[faixa].um : PREDICADO[faixa].varios;
}

/**
 * Frase do herói do relatório, montada só a partir das contagens. Não afirma ausência de problemas:
 * zero apontamentos significa apenas que a IA não registrou nada nas fotos enviadas.
 */
export function fraseResumoRelatorio(itens: ReadonlyArray<{ gravidade: GravidadeAchado | null }>): string {
  const contagem = contarPorGravidade(itens);
  if (contagem.total === 0) return "A IA não registrou apontamentos nas fotos enviadas.";

  const faixas = (["atencao", "checar", "leve"] as const).filter((faixa) => contagem[faixa] > 0);
  if (contagem.total === 1) return `O único apontamento ${predicado(faixas[0], 1)}.`;
  if (faixas.length === 1) return `Os ${contagem.total} apontamentos ${predicado(faixas[0], 2)}.`;

  const partes = faixas.map((faixa) => `${contagem[faixa]} ${predicado(faixa, contagem[faixa])}`);
  const lista = `${partes.slice(0, -1).join(", ")} e ${partes.at(-1)}`;
  return `Dos ${contagem.total} apontamentos, ${lista}.`;
}
