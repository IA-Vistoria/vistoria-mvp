import { describe, expect, it } from "vitest";
import { escolherAchadoGuia } from "./guided-hint";
import type { AchadoAnaliseImagem, ImagemAnaliseResponse } from "./types";

function achado(overrides: Partial<AchadoAnaliseImagem>): AchadoAnaliseImagem {
  return {
    indice: 0,
    tipo: "FISSURA_APARENTE",
    descricao: "descricao",
    gravidade: "MEDIA",
    confianca: "ALTA",
    localizacao: null,
    mensagemGuiada: "mensagem",
    areaMarcada: null,
    ...overrides,
  };
}

function imagemAnalise(achados: AchadoAnaliseImagem[]): ImagemAnaliseResponse {
  return { statusAnalise: "CONCLUIDA", qualidade: "SUFICIENTE", resumoGeral: "resumo", achados };
}

describe("escolherAchadoGuia", () => {
  it("ignora achados de foto insuficiente mesmo com alta confiança", () => {
    expect(escolherAchadoGuia([{ ...imagemAnalise([achado({ gravidade: "CRITICA" })]),
      qualidade: "INSUFICIENTE" }])).toBeNull();
  });
  it("retorna null quando não há nenhum achado", () => {
    expect(escolherAchadoGuia([imagemAnalise([])])).toBeNull();
  });

  it("retorna null quando só há achados de baixa confiança", () => {
    const analise = imagemAnalise([achado({ confianca: "BAIXA" }), achado({ confianca: null })]);
    expect(escolherAchadoGuia([analise])).toBeNull();
  });

  it("retorna o único achado relevante quando há só um", () => {
    const relevante = achado({ indice: 1, confianca: "MEDIA" });
    const analise = imagemAnalise([achado({ indice: 0, confianca: "BAIXA" }), relevante]);
    expect(escolherAchadoGuia([analise])).toEqual(relevante);
  });

  it("escolhe o achado de maior gravidade entre vários relevantes", () => {
    const baixaGravidade = achado({ indice: 0, gravidade: "MEDIA" });
    const altaGravidade = achado({ indice: 1, gravidade: "CRITICA" });
    const analise = imagemAnalise([baixaGravidade, altaGravidade]);
    expect(escolherAchadoGuia([analise])).toEqual(altaGravidade);
  });

  it("desempata por menor índice quando a gravidade é igual", () => {
    const primeiro = achado({ indice: 0, gravidade: "ALTA" });
    const segundo = achado({ indice: 1, gravidade: "ALTA" });
    const analise = imagemAnalise([primeiro, segundo]);
    expect(escolherAchadoGuia([analise])).toEqual(primeiro);
  });

  it("considera achados de várias imagens de visão geral juntas", () => {
    const daPrimeiraFoto = achado({ indice: 0, gravidade: "BAIXA" });
    const daSegundaFoto = achado({ indice: 0, gravidade: "ALTA" });
    const resultado = escolherAchadoGuia([
      imagemAnalise([daPrimeiraFoto]),
      imagemAnalise([daSegundaFoto]),
    ]);
    expect(resultado).toEqual(daSegundaFoto);
  });
});
