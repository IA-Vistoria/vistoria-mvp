import { describe, expect, it } from "vitest";
import { respostaDaFoto } from "./photo-reply";
import type { AchadoAnaliseImagem, ImagemAnaliseResponse } from "./types";

function achado(confianca: string): AchadoAnaliseImagem {
  return { indice: 0, tipo: "MOFO", descricao: "d", gravidade: "MEDIA", confianca, localizacao: null,
    mensagemGuiada: null, areaMarcada: null };
}

function analise(overrides: Partial<ImagemAnaliseResponse>): ImagemAnaliseResponse {
  return { statusAnalise: "CONCLUIDA", resumoGeral: "Parede e piso visíveis, sem manchas.", qualidade: "SUFICIENTE",
    orientacaoNovaCaptura: null, achados: [], ...overrides };
}

describe("respostaDaFoto", () => {
  it.each(["PENDENTE", "PROCESSANDO"] as const)("avisa que está analisando quando %s", (status) => {
    expect(respostaDaFoto(status, undefined)).toBe("Estou analisando esta foto…");
  });

  it("mostra o resumo da IA para foto concluída e suficiente", () => {
    expect(respostaDaFoto("CONCLUIDA", analise({}))).toBe("Parede e piso visíveis, sem manchas.");
  });

  it("não repete o resumo quando a foto tem achado de confiança baixa", () => {
    expect(respostaDaFoto("CONCLUIDA", analise({ achados: [achado("ALTA"), achado("BAIXA")] }))).toBe("Analisei esta foto.");
  });

  it("orienta nova foto quando a qualidade é insuficiente", () => {
    expect(respostaDaFoto("CONCLUIDA", analise({ qualidade: "INSUFICIENTE", orientacaoNovaCaptura: "Acenda a luz e fotografe de novo." })))
      .toBe("Essa ficou difícil de analisar: Acenda a luz e fotografe de novo.");
  });

  it("avisa a falha da análise", () => {
    expect(respostaDaFoto("FALHOU", analise({ statusAnalise: "FALHOU" }))).toBe("Não consegui analisar esta foto agora.");
  });

  it("prefere a resposta conversacional da IA ao resumo técnico", () => {
    expect(respostaDaFoto("CONCLUIDA", analise({ respostaConversa: "O box aparece bem. Agora fotografe o ralo." })))
      .toBe("O box aparece bem. Agora fotografe o ralo.");
  });

  it("usa texto neutro quando a IA não devolveu resumo", () => {
    expect(respostaDaFoto("CONCLUIDA", analise({ resumoGeral: null }))).toBe("Analisei esta foto.");
  });
});
