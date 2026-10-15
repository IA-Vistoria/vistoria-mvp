"use client";

import { useState } from "react";

import { resolverTexto, type EntradaPlaybook } from "./playbook";

const NIVEL: Record<string, string> = { CRITICA: "crítica", ALTA: "alta", MEDIA: "média", BAIXA: "baixa" };

type Duvida = "gravidade" | "pedido";

interface PontoDuvidasProps {
  entrada: EntradaPlaybook;
  gravidade: string;
  confianca: string;
  ambiente: string;
  elemento: string | null;
}

/**
 * Perguntas prontas sobre um ponto da verificação, respondidas só com o playbook e os dados da análise: nenhum
 * texto livre do modelo e nenhuma chamada de rede. Recolhido por padrão para não ocupar a área da conversa no celular.
 */
export function PontoDuvidas({ entrada, gravidade, confianca, ambiente, elemento }: PontoDuvidasProps) {
  const [aberta, setAberta] = useState<Duvida | null>(null);

  const resposta = aberta === "gravidade"
    ? `A análise marcou este ponto com gravidade ${NIVEL[gravidade] ?? "indefinida"} e confiança ${NIVEL[confianca] ?? "indefinida"}. `
      + `É uma leitura automática da foto, não é um laudo: o que você vê no local vale mais. ${entrada.porQueImporta}`
    : aberta === "pedido"
      ? `Sugestão de pedido: “${resolverTexto(entrada.pedido, { ambiente, elemento })}” Só faz sentido se você confirmar o ponto no local.`
      : "";

  return (
    <details className="ponto-duvidas">
      <summary>Dúvidas sobre este ponto</summary>
      <div className="ponto-duvidas__chips">
        <button type="button" className="chip" aria-pressed={aberta === "gravidade"} onClick={() => setAberta("gravidade")}>
          Isso é grave?
        </button>
        <button type="button" className="chip" aria-pressed={aberta === "pedido"} onClick={() => setAberta("pedido")}>
          O que peço à construtora?
        </button>
      </div>
      <p role="status" className="ponto-duvidas__resposta">{resposta}</p>
    </details>
  );
}
