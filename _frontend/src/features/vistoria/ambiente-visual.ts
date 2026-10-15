export type TomAmbiente = "sala" | "cozinha" | "banheiro" | "quarto" | "area" | "neutro";

const TERMOS: ReadonlyArray<[RegExp, TomAmbiente]> = [
  [/\bsala\b/, "sala"],
  [/\bcozinha\b/, "cozinha"],
  [/\b(banheiro|lavabo)\b/, "banheiro"],
  [/\b(quarto|suite|dormitorio)\b/, "quarto"],
  [/\b(area|lavanderia|varanda|sacada)\b/, "area"],
];

function normalizar(nome: string): string {
  return nome.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

/**
 * Tom visual do ambiente a partir do nome livre: identidade para escanear listas, nunca estado.
 * Quando o nome cita dois tipos ("Banheiro da suíte"), vale o que aparece primeiro.
 */
export function tomDoAmbiente(nome: string | null | undefined): TomAmbiente {
  if (!nome) return "neutro";
  const texto = normalizar(nome);
  let melhor: { indice: number; tom: TomAmbiente } | null = null;
  for (const [termo, tom] of TERMOS) {
    const achado = termo.exec(texto);
    if (achado && (melhor === null || achado.index < melhor.indice)) melhor = { indice: achado.index, tom };
  }
  return melhor?.tom ?? "neutro";
}
