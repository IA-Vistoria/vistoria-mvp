import { describe, expect, it } from "vitest";
import {
  pontosSemRepeticao,
  apontamentoDaOrigem,
  formatarOrigem,
  lerOrigem,
  resumoEsclarecimentos,
  respostaDoSnapshot,
  cancelarComplemento,
  complementosDoPonto,
  dicaParaPonto,
  esclarecimentoEmAndamento,
  estadoEsclarecimento,
  iniciarComplemento,
  lerParametrosComplemento,
  montarParametrosComplemento,
  podeNovoDetalhe,
  pontosComplementaveis,
  respostaDoComplemento,
} from "./complemento-captura";
import { calcularRoteiro, proximoAlvo } from "./roteiro-captura";
import type {
  AchadoAnaliseImagem,
  Apontamento,
  ComplementoAnaliseSnapshot,
  AnaliseVistoria,
  ComplementoFotografico,
  ImagemAnaliseResponse,
  ImagemVistoria,
  ReferenciaAchado,
} from "./types";

const HASH = "a".repeat(64);
const ID = "11111111-1111-4111-8111-111111111111";

function achado(indice: number, localizacao: string | null, tipo = "FISSURA", referencia = true): AchadoAnaliseImagem {
  return {
    indice,
    tipo,
    descricao: `Descrição ${indice}`,
    gravidade: "MEDIA",
    confianca: "ALTA",
    localizacao,
    mensagemGuiada: null,
    areaMarcada: null,
    categoriaCodigo: tipo,
    referenciaComplemento: referencia ? { imagemId: 7, indiceAchado: indice, analiseHash: `${indice}`.repeat(64) } : null,
  };
}

function analise(achados: AchadoAnaliseImagem[], qualidade: ImagemAnaliseResponse["qualidade"] = "SUFICIENTE"): ImagemAnaliseResponse {
  return { statusAnalise: "CONCLUIDA", resumoGeral: null, qualidade, orientacaoNovaCaptura: null, achados };
}

function complemento(sobrescrever: Partial<ComplementoFotografico> = {}): ComplementoFotografico {
  return {
    id: ID,
    solicitacaoId: "22222222-2222-4222-8222-222222222222",
    imagemDetalheId: 40,
    ambienteId: 5,
    origem: { imagemId: 7, indiceAchado: 0, analiseHash: HASH },
    statusAnalise: "CONCLUIDA",
    resultadoComparacao: "REFORCA_INDICIO",
    correspondencia: "MESMA_REGIAO",
    qualidade: "SUFICIENTE",
    indicesAchadosRelacionados: [0],
    limitacoes: [],
    dataCriacao: "2026-10-14T10:00:00Z",
    ...sobrescrever,
  };
}

function foto(id: number, categoria: ImagemVistoria["categoria"], elementoAlvo: string | null): ImagemVistoria {
  return {
    id, ambienteId: 5, ambienteNome: "Sala", categoria, protocoloItem: null, dataUpload: "2026-10-14T10:00:00Z",
    conteudoUrl: `/imagens/${id}`, statusAnalise: "CONCLUIDA", elementoAlvo,
  };
}

describe("pontos complementáveis", () => {
  it("lista cada achado com referência, título e localização próprios", () => {
    const pontos = pontosComplementaveis(7, analise([achado(0, "parede norte"), achado(1, "canto da janela", "UMIDADE_OU_MOFO_APARENTE")]));

    expect(pontos).toHaveLength(2);
    expect(pontos[0]).toMatchObject({ localizacao: "parede norte", titulo: "Fissura aparente" });
    expect(pontos[1]).toMatchObject({ localizacao: "canto da janela", titulo: "Umidade ou mofo aparente" });
    expect(pontos[0].origem).not.toEqual(pontos[1].origem);
  });

  it("ignora achado sem referência, análise insuficiente e foto sem análise", () => {
    expect(pontosComplementaveis(7, analise([achado(0, "x", "FISSURA", false)]))).toEqual([]);
    expect(pontosComplementaveis(7, analise([achado(0, "x")], "INSUFICIENTE"))).toEqual([]);
    expect(pontosComplementaveis(7, undefined)).toEqual([]);
  });

  it("não depende de a cobertura do item estar completa: coberto com suspeita continua selecionável", () => {
    const fotos = [foto(7, "DETALHE", "PAREDES")];
    const analises = { 7: { ...analise([achado(0, "parede norte")]), elementosVisiveis: ["PAREDES"] } };
    const itens = calcularRoteiro(["PAREDES"], [], fotos, analises);

    expect(itens[0].estado).toBe("coberto");
    expect(pontosComplementaveis(7, analises[7])).toHaveLength(1);
  });

  it("usa título genérico e localização nula quando o provider não informou", () => {
    const pontos = pontosComplementaveis(7, analise([achado(0, "  ", "TIPO_DESCONHECIDO")]));
    expect(pontos[0]).toMatchObject({ titulo: "Ponto de atenção", localizacao: null });
  });
});

describe("estado do esclarecimento", () => {
  it("sem complemento, em análise e falha", () => {
    expect(estadoEsclarecimento([])).toBe("sem_complemento");
    expect(estadoEsclarecimento([complemento({ statusAnalise: "PENDENTE", resultadoComparacao: null })])).toBe("em_analise");
    expect(estadoEsclarecimento([complemento({ statusAnalise: "PROCESSANDO", resultadoComparacao: null })])).toBe("em_analise");
    expect(estadoEsclarecimento([complemento({ statusAnalise: "FALHOU", resultadoComparacao: null })])).toBe("falhou");
  });

  it("reforçado, não sustentado e inconclusivo", () => {
    expect(estadoEsclarecimento([complemento()])).toBe("reforcado");
    expect(estadoEsclarecimento([complemento({ resultadoComparacao: "NAO_SUSTENTA_INDICIO", indicesAchadosRelacionados: [] })])).toBe("nao_sustentado");
    expect(estadoEsclarecimento([complemento({ resultadoComparacao: "INCONCLUSIVO" })])).toBe("inconclusivo");
  });

  it("detalhe insuficiente ou região diferente nunca vira reforço, mesmo se o servidor disser o contrário", () => {
    expect(estadoEsclarecimento([complemento({ qualidade: "INSUFICIENTE" })])).toBe("inconclusivo");
    expect(estadoEsclarecimento([complemento({ correspondencia: "OUTRA_REGIAO" })])).toBe("inconclusivo");
    expect(estadoEsclarecimento([complemento({ correspondencia: "INCERTA", resultadoComparacao: "NAO_SUSTENTA_INDICIO" })])).toBe("inconclusivo");
  });

  it("vale o complemento mais recente do ponto", () => {
    const antigo = complemento({ id: "a", dataCriacao: "2026-10-14T09:00:00Z", resultadoComparacao: "INCONCLUSIVO" });
    const novo = complemento({ id: "b", dataCriacao: "2026-10-14T11:00:00Z" });
    expect(estadoEsclarecimento([novo, antigo])).toBe("reforcado");
  });

  it("identifica esclarecimento em andamento", () => {
    expect(esclarecimentoEmAndamento([complemento(), complemento({ id: "b", statusAnalise: "PROCESSANDO" })])).toBe(true);
    expect(esclarecimentoEmAndamento([complemento()])).toBe(false);
  });

  it("filtra complementos pelo ponto de origem", () => {
    const outro = complemento({ id: "b", origem: { imagemId: 7, indiceAchado: 1, analiseHash: HASH } });
    const ponto: ReferenciaAchado = { imagemId: 7, indiceAchado: 1, analiseHash: "x" };
    expect(complementosDoPonto([complemento(), outro], ponto)).toEqual([outro]);
  });
});

describe("resposta do complemento", () => {
  it("usa os textos comparativos e nunca fala em confirmação ou resolução", () => {
    expect(respostaDoComplemento(complemento())).toContain("O detalhe reforça o indício nas fotos");
    expect(respostaDoComplemento(complemento({ resultadoComparacao: "NAO_SUSTENTA_INDICIO", indicesAchadosRelacionados: [] })))
      .toContain("O detalhe não sustenta o indício inicial; isso não descarta um problema");
    const inconclusivo = respostaDoComplemento(complemento({ resultadoComparacao: "INCONCLUSIVO" }));
    expect(inconclusivo).toContain("Ainda não foi possível esclarecer");
    for (const c of [
      complemento(),
      complemento({ resultadoComparacao: "NAO_SUSTENTA_INDICIO" }),
      complemento({ resultadoComparacao: "INCONCLUSIVO" }),
      complemento({ qualidade: "INSUFICIENTE" }),
      complemento({ statusAnalise: "FALHOU", resultadoComparacao: null }),
      complemento({ statusAnalise: "PROCESSANDO", resultadoComparacao: null }),
    ]) {
      expect(respostaDoComplemento(c)).not.toMatch(/confirmado|resolvido|aprovado|garant/i);
    }
  });

  it("explica a falha e oferece caminho sem culpar a pessoa", () => {
    const texto = respostaDoComplemento(complemento({ statusAnalise: "FALHOU", resultadoComparacao: null }));
    expect(texto).toMatch(/Não consegui comparar/);
    expect(texto).toMatch(/tentar de novo|seguir sem/);
  });

  it("dispensado deixa claro que o ponto segue sem esclarecimento", () => {
    const texto = respostaDoComplemento(complemento({ statusAnalise: "FALHOU", resultadoComparacao: null, dispensadoEm: "2026-10-14T12:00:00Z" }));
    expect(texto).toMatch(/sem este esclarecimento/);
  });

  it("detalhe insuficiente pede outra foto em vez de concluir", () => {
    const texto = respostaDoComplemento(complemento({ qualidade: "INSUFICIENTE", resultadoComparacao: "INCONCLUSIVO" }));
    expect(texto).toMatch(/outra foto|mais perto|boa luz/i);
  });
});

describe("intenção de captura", () => {
  const origem: ReferenciaAchado = { imagemId: 7, indiceAchado: 1, analiseHash: HASH };

  it("iniciar suspende o roteiro e cancelar o devolve exatamente como estava", () => {
    const fotos = [foto(1, "VISAO_GERAL", null)];
    const antes = proximoAlvo(calcularRoteiro(["PAREDES", "PORTA"], [], fotos, {}));

    const intencao = iniciarComplemento(origem, "CHECKLIST");
    expect(intencao).toEqual({ tipo: "COMPLEMENTO", origem, retorno: "CHECKLIST" });

    expect(cancelarComplemento()).toEqual({ tipo: "ROTEIRO" });
    const depois = proximoAlvo(calcularRoteiro(["PAREDES", "PORTA"], [], fotos, {}));
    expect(depois).toBe(antes);
  });

  it("detalhe insuficiente do complemento não marca o item como coberto", () => {
    const fotos = [foto(1, "VISAO_GERAL", null), foto(40, "DETALHE", "PAREDES")];
    const analises = { 40: { ...analise([], "INSUFICIENTE"), elementosVisiveis: ["PAREDES"] } };

    const itens = calcularRoteiro(["PAREDES"], [], fotos, analises);

    expect(itens[0].estado).toBe("pendente");
    expect(proximoAlvo(itens)).toBe("PAREDES");
  });
});

describe("parâmetros de retomada", () => {
  it("gera e lê só ID válido e retorno do enum", () => {
    const parametros = montarParametrosComplemento(ID, "VERIFICACAO");
    expect(parametros).toBe(`complemento=${ID}&retorno=VERIFICACAO`);

    expect(lerParametrosComplemento(new URLSearchParams(parametros))).toEqual({ complementoId: ID, retorno: "VERIFICACAO" });
  });

  it("rejeita ID fora do formato, retorno desconhecido e ausência", () => {
    expect(lerParametrosComplemento(new URLSearchParams("complemento=abc&retorno=CAPTURA"))).toBeNull();
    expect(lerParametrosComplemento(new URLSearchParams(`complemento=${ID}&retorno=HOME`))).toBeNull();
    expect(lerParametrosComplemento(new URLSearchParams(`complemento=${ID}`))).toBeNull();
    expect(lerParametrosComplemento(new URLSearchParams(""))).toBeNull();
    expect(lerParametrosComplemento(new URLSearchParams(`complemento=${encodeURIComponent("../x")}&retorno=CAPTURA`))).toBeNull();
  });
});

describe("novo detalhe e dica", () => {
  it("só oferece novo detalhe sem esclarecimento, após inconclusivo ou após seguir sem ele", () => {
    expect(podeNovoDetalhe([])).toBe(true);
    expect(podeNovoDetalhe([complemento({ resultadoComparacao: "INCONCLUSIVO" })])).toBe(true);
    expect(podeNovoDetalhe([complemento({ statusAnalise: "FALHOU", resultadoComparacao: null, dispensadoEm: "2026-10-14T12:00:00Z" })])).toBe(true);
    expect(podeNovoDetalhe([complemento()])).toBe(false);
    expect(podeNovoDetalhe([complemento({ resultadoComparacao: "NAO_SUSTENTA_INDICIO" })])).toBe(false);
    expect(podeNovoDetalhe([complemento({ statusAnalise: "PROCESSANDO", resultadoComparacao: null })])).toBe(false);
    expect(podeNovoDetalhe([complemento({ statusAnalise: "FALHOU", resultadoComparacao: null })])).toBe(false);
  });

  it("a dica cita a localização só quando existe", () => {
    const base = { origem: { imagemId: 1, indiceAchado: 0, analiseHash: HASH }, titulo: "Fissura", area: null };
    expect(dicaParaPonto({ ...base, localizacao: "parede norte" })).toContain("“parede norte”");
    expect(dicaParaPonto({ ...base, localizacao: null })).not.toContain("“");
  });
});

function snapshot(sobrescrever: Partial<ComplementoAnaliseSnapshot> = {}): ComplementoAnaliseSnapshot {
  return {
    complementoId: ID, origem: { imagemId: 7, indiceAchado: 0, analiseHash: HASH }, imagemDetalheId: 40, dispensado: false,
    correspondencia: "MESMA_REGIAO", resultado: "REFORCA_INDICIO", indicesAchadosRelacionados: [0], limitacoes: [],
    manifestacoesAnteriores: null, ...sobrescrever,
  };
}

function apontamento(id: string, referencia: ReferenciaAchado | null, membros: Apontamento["membros"]): Apontamento {
  return {
    id, ambienteId: 5, ambienteNome: "Sala", elemento: "PAREDES", defeito: "TRINCA_FISSURA", titulo: "Paredes · fissura",
    gravidade: "ALTA", confianca: "ALTA", representante: membros[0], membros, fotos: membros.map((m) => m.imagemId),
    respondido: false, decisao: null, referenciaComplemento: referencia,
  };
}

describe("snapshots do documento v3", () => {
  it("o texto da comparação vem do snapshot e nunca fala em confirmação", () => {
    expect(respostaDoSnapshot(snapshot())).toContain("O detalhe reforça o indício nas fotos");
    expect(respostaDoSnapshot(snapshot({ resultado: "NAO_SUSTENTA_INDICIO", indicesAchadosRelacionados: [] })))
      .toContain("não sustenta o indício inicial");
    expect(respostaDoSnapshot(snapshot({ resultado: "INCONCLUSIVO" }))).toContain("Ainda não foi possível esclarecer");
    expect(respostaDoSnapshot(snapshot({ dispensado: true, resultado: null, correspondencia: null }))).toMatch(/sem este esclarecimento/);
    expect(respostaDoSnapshot(snapshot({ correspondencia: "OUTRA_REGIAO" }))).toContain("outra região");
  });

  it("resume só o esclarecimento mais recente de cada ponto", () => {
    const analise = {
      complementos: [
        snapshot({ complementoId: "a", resultado: "INCONCLUSIVO" }),
        snapshot({ complementoId: "b", resultado: "REFORCA_INDICIO" }),
        snapshot({ complementoId: "c", origem: { imagemId: 7, indiceAchado: 1, analiseHash: HASH }, resultado: "INCONCLUSIVO" }),
        snapshot({ complementoId: "d", origem: { imagemId: 9, indiceAchado: 0, analiseHash: HASH }, dispensado: true, resultado: null, correspondencia: null }),
        snapshot({ complementoId: "e", origem: { imagemId: 11, indiceAchado: 0, analiseHash: HASH }, correspondencia: "INCERTA" }),
      ],
    } as AnaliseVistoria;

    expect(resumoEsclarecimentos(analise)).toEqual({ inconclusivos: 2, dispensados: 1 });
    expect(resumoEsclarecimentos(null)).toEqual({ inconclusivos: 0, dispensados: 0 });
    expect(resumoEsclarecimentos({} as AnaliseVistoria)).toEqual({ inconclusivos: 0, dispensados: 0 });
  });
});

describe("origem de retorno", () => {
  it("formata e lê somente o par imagem-índice", () => {
    expect(formatarOrigem({ imagemId: 7, indiceAchado: 1 })).toBe("7-1");
    expect(lerOrigem("7-1")).toEqual({ imagemId: 7, indiceAchado: 1 });
    for (const invalido of ["7", "a-1", "7-b", "-1", "7--1", "7-1-2", "../x", "", null, undefined, "0-0"]) {
      expect(lerOrigem(invalido)).toBeNull();
    }
  });

  it("acha o apontamento pela origem canônica mesmo quando o representante mudou", () => {
    const origem = { imagemId: 7, indiceAchado: 0 };
    const mudou = apontamento("a-40-0", { imagemId: 7, indiceAchado: 0, analiseHash: HASH }, [{ imagemId: 40, indiceAchado: 0 }, { imagemId: 7, indiceAchado: 0 }]);
    const outro = apontamento("a-8-0", { imagemId: 8, indiceAchado: 0, analiseHash: HASH }, [{ imagemId: 8, indiceAchado: 0 }]);

    expect(apontamentoDaOrigem([outro, mudou], origem)?.id).toBe("a-40-0");
    // sem referência no servidor antigo, vale o membro
    const semReferencia = apontamento("a-7-0", null, [{ imagemId: 7, indiceAchado: 0 }]);
    expect(apontamentoDaOrigem([outro, semReferencia], origem)?.id).toBe("a-7-0");
    expect(apontamentoDaOrigem([outro], origem)).toBeUndefined();
  });
});

describe("pontosSemRepeticao", () => {
  const ponto = (imagemId: number, titulo: string, localizacao: string | null) => ({
    origem: { imagemId, indiceAchado: 0, analiseHash: "h" }, titulo, localizacao, area: null,
  });

  it("o mesmo ponto visto em várias fotos mantém o convite só na foto mais recente", () => {
    const porFoto = [
      { fotoId: 1, pontos: [ponto(1, "Fissura aparente", "Encontro entre parede e teto")] },
      { fotoId: 2, pontos: [] },
      { fotoId: 3, pontos: [ponto(3, "Fissura aparente", "Encontro entre parede e teto")] },
    ];
    const resultado = pontosSemRepeticao(porFoto);
    expect(resultado.get(1)).toEqual([]);
    expect(resultado.get(3)).toHaveLength(1);
  });

  it("ignora caixa, acento e espaços ao comparar; pontos diferentes continuam todos", () => {
    const porFoto = [
      { fotoId: 1, pontos: [ponto(1, "Umidade ou infiltração aparente", "Parede da JANELA "), ponto(1, "Fissura aparente", "Teto")] },
      { fotoId: 2, pontos: [ponto(2, "Umidade ou infiltracao aparente", "parede da janela")] },
    ];
    const resultado = pontosSemRepeticao(porFoto);
    expect(resultado.get(1)?.map((p) => p.titulo)).toEqual(["Fissura aparente"]);
    expect(resultado.get(2)?.map((p) => p.titulo)).toEqual(["Umidade ou infiltracao aparente"]);
  });

  it("sem localização, o título sozinho identifica o ponto", () => {
    const resultado = pontosSemRepeticao([
      { fotoId: 1, pontos: [ponto(1, "Ponto de atenção", null)] },
      { fotoId: 2, pontos: [ponto(2, "Ponto de atenção", null)] },
    ]);
    expect(resultado.get(1)).toEqual([]);
    expect(resultado.get(2)).toHaveLength(1);
  });
});
