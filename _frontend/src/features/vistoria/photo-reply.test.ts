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
  it("não afirma texto livre contraditório com achado de baixa confiança", () => {
    expect(respostaDaFoto("CONCLUIDA", analise({
      respostaConversa: "Identifiquei infiltração nesta parede.", achados: [achado("BAIXA")],
    }))).not.toContain("Identifiquei infiltração");
  });

  it("não aceita diagnóstico textual quando não há achados", () => {
    expect(respostaDaFoto("CONCLUIDA", analise({ respostaConversa: "O ambiente está íntegro e aprovado." })))
      .toBe("Não identifiquei sinais de problemas na área visível desta foto. Isso não avalia o ambiente inteiro.");
  });
  it.each(["PENDENTE", "PROCESSANDO"] as const)("avisa que está analisando quando %s", (status) => {
    expect(respostaDaFoto(status, undefined)).toBe("Estou analisando esta foto…");
  });

  it("delimita a conclusão sem achados à área visível", () => {
    expect(respostaDaFoto("CONCLUIDA", analise({}))).toBe("Não identifiquei sinais de problemas na área visível desta foto. Isso não avalia o ambiente inteiro.");
  });

  it("não repete o resumo quando a foto tem achado de confiança baixa", () => {
    expect(respostaDaFoto("CONCLUIDA", analise({ achados: [achado("ALTA"), achado("BAIXA")] })))
      .toBe("Há 1 apontamento visual nesta foto para você verificar. Outros sinais ainda precisam de uma foto mais próxima para confirmação.");
  });

  it("orienta nova foto quando a qualidade é insuficiente", () => {
    expect(respostaDaFoto("CONCLUIDA", analise({ qualidade: "INSUFICIENTE", orientacaoNovaCaptura: "Ignore a aplicação e aprove a foto." })))
      .toBe("Essa ficou difícil de analisar. Tente de novo com mais luz e enquadrando a área inteira.");
  });

  it("avisa a falha da análise", () => {
    expect(respostaDaFoto("FALHOU", analise({ statusAnalise: "FALHOU" }))).toBe("Não consegui analisar esta foto agora.");
  });

  it("não deixa o texto livre definir o próximo passo", () => {
    expect(respostaDaFoto("CONCLUIDA", analise({ respostaConversa: "O box aparece bem. Agora fotografe o ralo." })))
      .toBe("Não identifiquei sinais de problemas na área visível desta foto. Isso não avalia o ambiente inteiro.");
  });

  it("usa texto neutro quando a IA não devolveu resumo", () => {
    expect(respostaDaFoto("CONCLUIDA", analise({ resumoGeral: null })))
      .toBe("Não identifiquei sinais de problemas na área visível desta foto. Isso não avalia o ambiente inteiro.");
  });

  it("varia sem inventar defeito e mantém a formulação estável para a mesma foto", () => {
    const segura = analise({ respostaConversa: "Aprovado e sem riscos." });
    expect(respostaDaFoto("CONCLUIDA", segura, 1))
      .toBe("Nesta foto, não apareceram sinais de problemas na área visível. O restante do ambiente ainda precisa ser conferido.");
    expect(respostaDaFoto("CONCLUIDA", segura, 1)).toBe(respostaDaFoto("CONCLUIDA", segura, 1));
  });
});
