import { Bath, BedDouble, CookingPot, DoorOpen, Leaf, Sofa, type LucideIcon } from "lucide-react";

import { tomDoAmbiente, type TomAmbiente } from "./ambiente-visual";

const ICONE: Record<TomAmbiente, LucideIcon> = {
  sala: Sofa,
  cozinha: CookingPot,
  banheiro: Bath,
  quarto: BedDouble,
  area: Leaf,
  neutro: DoorOpen,
};

/** Ícone decorativo do ambiente com o tom dele; o nome do ambiente vem sempre em texto ao lado. */
export function AmbienteIcone({ nome, tamanho = "md" }: { nome: string | null | undefined; tamanho?: "sm" | "md" }) {
  const tom = tomDoAmbiente(nome);
  const Icone = ICONE[tom];
  return (
    <span className={`ambiente-icone ambiente-icone--${tom} ambiente-icone--${tamanho}`} aria-hidden="true">
      <Icone size={tamanho === "sm" ? 14 : 20} strokeWidth={2.2} />
    </span>
  );
}
