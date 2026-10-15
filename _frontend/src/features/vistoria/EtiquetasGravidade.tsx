import type { ContagemGravidade } from "./resumo-gravidade";

const FAIXAS = [
  { chave: "atencao", rotulo: "atenção" },
  { chave: "checar", rotulo: "checar" },
  { chave: "leve", rotulo: "leve" },
] as const;

/** Etiquetas "N atenção · N checar · N leve" com a cor de cada gravidade; faixas zeradas não aparecem. */
export function EtiquetasGravidade({ contagem, className = "" }: { contagem: ContagemGravidade; className?: string }) {
  const faixas = FAIXAS.filter(({ chave }) => contagem[chave] > 0);
  if (faixas.length === 0) return null;
  return (
    <span className={`etiquetas-gravidade ${className}`.trim()}>
      {faixas.map(({ chave, rotulo }) => (
        <span key={chave} className={`etiqueta-gravidade etiqueta-gravidade--${chave}`}>
          {`${contagem[chave]} ${rotulo}`}
        </span>
      ))}
    </span>
  );
}
