import { describe, expect, it } from "vitest";
import {
  META_VISAO_GERAL,
  calcularRoteiro,
  coberturaNovaPorFoto,
  dicaEnquadramento,
  etapaAtual,
  instrucaoGuia,
  proximoAlvo,
  roteiroCompleto,
  rotuloBotaoCaptura,
} from "./roteiro-captura";
import type { CategoriaEvidencia, ImagemAnaliseResponse, ImagemVistoria } from "./types";

function foto(
  id: number,
  categoria: CategoriaEvidencia,
  statusAnalise: ImagemVistoria["statusAnalise"],
  elementoAlvo: string | null = null,
): ImagemVistoria {
  return {
    id,
    ambienteId: 5,
    ambienteNome: "Sala",
    categoria,
    protocoloItem: null,
    dataUpload: "2026-10-13T10:00:00Z",
    conteudoUrl: `/imagens/${id}`,
    statusAnalise,
    elementoAlvo,
  };
}

function analise(
  imagemId: number,
  qualidade: ImagemAnaliseResponse["qualidade"],
  elementosVisiveis: string[] = [],
  statusAnalise: ImagemAnaliseResponse["statusAnalise"] = "CONCLUIDA",
): Record<number, ImagemAnaliseResponse> {
  return {
    [imagemId]: {
      statusAnalise,
      resumoGeral: null,
      qualidade,
      orientacaoNovaCaptura: null,
      achados: [],
      elementosVisiveis,
    },
  };
}

describe("roteiro de captura", () => {
  it("retoma detalhes existentes mesmo sem a preferência local de pular", () => {
    expect(etapaAtual({ fotosVisaoGeral: 1, fotosDetalhe: 1, refazerVisaoGeral: false, pulouParaDetalhes: false })).toBe("DETALHE");
  });

  it("aguarda itens em análise em vez de pedir um pendente inexistente", () => {
    const itens = calcularRoteiro(["PORTA"], [], [foto(10, "DETALHE", "PROCESSANDO", "PORTA")], analise(10, null, [], "PROCESSANDO"));
    const texto = instrucaoGuia({ etapa: "DETALHE", fotosVisaoGeral: 4, alvo: null, itens, refazerVisaoGeral: false, temAchadoGuia: false });
    expect(texto).toMatch(/analisando|análise/i);
    expect(texto).not.toMatch(/Checklist coberto|Escolha um item pendente/);
    expect(roteiroCompleto(itens)).toBe(false);
  });

  it("prioriza acompanhar a última foto sem impedir captura opcional", () => {
    const contexto = { etapa: "DETALHE" as const, fotosVisaoGeral: 4, alvo: "PORTA", itens: [], refazerVisaoGeral: false, temAchadoGuia: false, aguardandoFoto: true };
    expect(instrucaoGuia(contexto)).toMatch(/aguarde.*resultado/i);
    expect(rotuloBotaoCaptura(contexto)).toBe("Continuar fotografando");
  });

  it("calcula os quatro estados sem deixar uma dispensa esconder uma cobertura", () => {
    const fotos = [
      foto(10, "DETALHE", "CONCLUIDA", "JANELA_ESQUADRIA"),
      foto(11, "DETALHE", "PENDENTE", "TETO_FORRO"),
    ];
    const itens = calcularRoteiro(
      ["JANELA_ESQUADRIA", "PORTA", "TETO_FORRO", "PAREDES"],
      ["JANELA_ESQUADRIA", "PORTA"],
      fotos,
      { ...analise(10, "SUFICIENTE", ["JANELA_ESQUADRIA"]), ...analise(11, null, [], "PENDENTE") },
    );

    expect(itens).toEqual([
      expect.objectContaining({ codigo: "JANELA_ESQUADRIA", estado: "coberto", fotoId: 10 }),
      expect.objectContaining({ codigo: "PORTA", estado: "dispensado", fotoId: null }),
      expect.objectContaining({ codigo: "TETO_FORRO", estado: "em_analise", fotoId: null }),
      expect.objectContaining({ codigo: "PAREDES", estado: "pendente", fotoId: null }),
    ]);
  });

  it("não cobre nem deixa em análise um alvo cuja foto foi insuficiente", () => {
    const itens = calcularRoteiro(
      ["PORTA"],
      [],
      [foto(10, "DETALHE", "CONCLUIDA", "PORTA")],
      analise(10, "INSUFICIENTE"),
    );

    expect(itens).toEqual([expect.objectContaining({ codigo: "PORTA", estado: "pendente", fotoId: null })]);
  });

  it("volta o item a pendente quando a única foto que o cobria é removida", () => {
    const fotoQueCobre = foto(10, "DETALHE", "CONCLUIDA", "PORTA");
    const analises = analise(10, "SUFICIENTE", ["PORTA"]);

    expect(calcularRoteiro(["PORTA"], [], [fotoQueCobre], analises)[0]).toMatchObject({
      estado: "coberto",
      fotoId: 10,
    });
    expect(calcularRoteiro(["PORTA"], [], [], {})[0]).toMatchObject({
      estado: "pendente",
      fotoId: null,
    });
  });

  it("visão geral nunca cobre item, mesmo quando a IA lista vários elementos (AC-1)", () => {
    const cobertura = coberturaNovaPorFoto(
      [foto(10, "VISAO_GERAL", "CONCLUIDA")],
      analise(10, "SUFICIENTE", ["PAREDES", "TETO_FORRO", "PISO_RODAPE", "JANELA_ESQUADRIA"]),
    );
    expect(cobertura).toEqual({});
    const itens = calcularRoteiro(["PAREDES", "PORTA"], [], [foto(10, "VISAO_GERAL", "CONCLUIDA")],
      analise(10, "SUFICIENTE", ["PAREDES", "PORTA"]));
    expect(itens.map((i) => i.estado)).toEqual(["pendente", "pendente"]);
  });

  it("detalhe cobre só o alvo pedido, não os outros elementos que apareceram (AC-2)", () => {
    const cobertura = coberturaNovaPorFoto(
      [foto(11, "DETALHE", "CONCLUIDA", "PORTA")],
      analise(11, "SUFICIENTE", ["PORTA", "PAREDES", "PISO_RODAPE"]),
    );
    expect(cobertura).toEqual({ 11: ["PORTA"] });
  });

  it("detalhe cuja IA não viu o alvo fica pendente, e a 2ª foto suficiente do mesmo alvo o cobre (AC-3)", () => {
    const primeira = foto(11, "DETALHE", "CONCLUIDA", "PORTA");
    const segunda = foto(12, "DETALHE", "CONCLUIDA", "PORTA");
    const semAlvo = analise(11, "SUFICIENTE", ["PAREDES"]);

    expect(coberturaNovaPorFoto([primeira], semAlvo)).toEqual({});
    expect(calcularRoteiro(["PORTA"], [], [primeira], semAlvo)[0]).toMatchObject({ estado: "pendente" });

    const duas = { ...semAlvo, ...analise(12, "SUFICIENTE", ["PAREDES"]) };
    expect(coberturaNovaPorFoto([primeira, segunda], duas)).toEqual({ 12: ["PORTA"] });
    expect(calcularRoteiro(["PORTA"], [], [primeira, segunda], duas)[0]).toMatchObject({ estado: "coberto", fotoId: 12 });
  });

  it("detalhe sem alvo e foto insuficiente não cobrem nada (AC-4)", () => {
    const cobertura = coberturaNovaPorFoto(
      [foto(10, "DETALHE", "CONCLUIDA"), foto(12, "DETALHE", "CONCLUIDA", "TETO_FORRO")],
      { ...analise(10, "SUFICIENTE", ["PAREDES"]), ...analise(12, "INSUFICIENTE", ["TETO_FORRO"]) },
    );
    expect(cobertura).toEqual({});
  });

  it("escolhe o próximo pendente de modo determinístico, salvo seleção pendente explícita", () => {
    const itens = calcularRoteiro(
      ["PORTA", "JANELA_ESQUADRIA", "PAREDES"],
      ["PORTA"],
      [],
      {},
    );

    expect(proximoAlvo(itens)).toBe("JANELA_ESQUADRIA");
    expect(proximoAlvo(itens, "PAREDES")).toBe("PAREDES");
    expect(proximoAlvo(itens, "PORTA")).toBe("JANELA_ESQUADRIA");
    expect(roteiroCompleto([...itens.slice(0, 1), { ...itens[1], estado: "coberto" }, { ...itens[2], estado: "coberto" }])).toBe(true);
  });

  it("fica na visão geral até a meta, aceita salto e prioriza a recaptura", () => {
    expect(META_VISAO_GERAL).toBe(4);
    expect(etapaAtual({ fotosVisaoGeral: 0, fotosDetalhe: 0, refazerVisaoGeral: false, pulouParaDetalhes: false })).toBe("VISAO_GERAL");
    expect(etapaAtual({ fotosVisaoGeral: 3, fotosDetalhe: 0, refazerVisaoGeral: false, pulouParaDetalhes: false })).toBe("VISAO_GERAL");
    expect(etapaAtual({ fotosVisaoGeral: 4, fotosDetalhe: 0, refazerVisaoGeral: false, pulouParaDetalhes: false })).toBe("DETALHE");
    expect(etapaAtual({ fotosVisaoGeral: 1, fotosDetalhe: 0, refazerVisaoGeral: false, pulouParaDetalhes: true })).toBe("DETALHE");
    expect(etapaAtual({ fotosVisaoGeral: 4, fotosDetalhe: 0, refazerVisaoGeral: true, pulouParaDetalhes: true })).toBe("VISAO_GERAL");
  });

  it("fornece dicas e textos locais estáveis para a captura", () => {
    const itens = calcularRoteiro(["JANELA_ESQUADRIA"], [], [], {});

    expect(dicaEnquadramento("JANELA_ESQUADRIA")).toContain("janela");
    expect(dicaEnquadramento("CODIGO_NOVO")).toContain("detalhe");
    expect(instrucaoGuia({ etapa: "VISAO_GERAL", fotosVisaoGeral: 1, alvo: null, itens, refazerVisaoGeral: false, temAchadoGuia: false })).toBe(
      "Registre a visão geral do ambiente (2 de 4), mostrando o espaço inteiro.",
    );
    expect(rotuloBotaoCaptura({ etapa: "VISAO_GERAL", fotosVisaoGeral: 1, alvo: null, refazerVisaoGeral: false, temAchadoGuia: false })).toBe(
      "Tirar visão geral (2 de 4)",
    );
    expect(instrucaoGuia({ etapa: "DETALHE", fotosVisaoGeral: 4, alvo: "JANELA_ESQUADRIA", itens, refazerVisaoGeral: false, temAchadoGuia: false })).toContain(
      "Agora fotografe janela.",
    );
    expect(rotuloBotaoCaptura({ etapa: "DETALHE", fotosVisaoGeral: 4, alvo: "JANELA_ESQUADRIA", refazerVisaoGeral: false, temAchadoGuia: false })).toBe(
      "Fotografar janela",
    );
  });

  it("usa a orientação genérica da tela quando o ambiente não tem elementos sugeridos", () => {
    const base = { etapa: "DETALHE" as const, fotosVisaoGeral: 4, alvo: null, refazerVisaoGeral: false, temAchadoGuia: false };

    expect(instrucaoGuia({ ...base, itens: [], detalheGenerico: "Agora fotografe os detalhes da sala: paredes e teto." })).toBe(
      "Agora fotografe os detalhes da sala: paredes e teto.",
    );
    expect(instrucaoGuia({ ...base, itens: [] })).toBe("Tire fotos de detalhe do ambiente, com boa iluminação.");
    const itens = calcularRoteiro(["PORTA"], [], [], {});
    expect(instrucaoGuia({ ...base, itens, detalheGenerico: "ignorado" })).toBe(
      "Escolha um item pendente do checklist para fotografar.",
    );
  });
});
