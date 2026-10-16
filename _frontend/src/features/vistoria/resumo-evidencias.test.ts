import { describe, expect, it } from "vitest";

import { resumirEvidencias } from "./resumo-evidencias";
import type { ImagemAnalise, ImagemAnaliseResponse, ImagemVistoria, VistoriaResponse } from "./types";

function foto(id: number, ambienteId: number | null, extra: Partial<ImagemVistoria> = {}): ImagemVistoria {
  return {
    id, ambienteId, ambienteNome: null, categoria: "VISAO_GERAL", protocoloItem: null,
    dataUpload: "2026-10-14T10:00:00", conteudoUrl: `/fotos/${id}`, statusAnalise: "CONCLUIDA", ...extra,
  };
}

function consolidada(imagemId: number, nivel: "SUFICIENTE" | "INSUFICIENTE" | null): ImagemAnalise {
  return {
    imagemId, storagePath: null, identificadorAnalise: null, ambiente: null, resumoGeral: null,
    limitacoes: [], orientacaoNovaCaptura: null,
    qualidade: nivel ? { utilizavel: nivel === "SUFICIENTE", nivel, problemas: [] } : null,
    achados: [],
  };
}

function incremental(
  qualidade: "SUFICIENTE" | "INSUFICIENTE" | null,
  status: ImagemAnaliseResponse["statusAnalise"] = "CONCLUIDA",
  elementosVisiveis: string[] = [],
): ImagemAnaliseResponse {
  return { statusAnalise: status, resumoGeral: null, qualidade, achados: [], elementosVisiveis };
}

function vistoria(imagens: ImagemVistoria[], analisadas: ImagemAnalise[] | null = null): VistoriaResponse {
  return {
    id: 1, version: 1, clienteId: 1, status: "EM_RASCUNHO", endereco: "Apto 1", tipoImovel: "APARTAMENTO",
    ambientes: [
      { id: 5, tipo: "SALA", nome: "Sala", ordem: 0 },
      { id: 6, tipo: "COZINHA", nome: "Cozinha", ordem: 1 },
    ],
    dataCriacao: "2026-10-14T09:00:00", dataConclusao: null, imagens,
    analiseIa: analisadas
      ? { version: 1, execucao: null, imagens: analisadas, ambientes: [], resultadoGeral: null, motivoResultadoGeral: null }
      : null,
    manifestacoes: [],
  };
}

describe("resumirEvidencias", () => {
  it("cômodo sem foto fica SEM_FOTOS e nunca conta como evidência", () => {
    const resumo = resumirEvidencias(vistoria([foto(1, 5)], [consolidada(1, "SUFICIENTE")]));
    const cozinha = resumo.ambientes.find((a) => a.ambienteId === 6)!;
    expect(cozinha.situacao).toBe("SEM_FOTOS");
    expect(cozinha.enviadas).toBe(0);
    expect(resumo.semFotos).toBe(1);
    expect(resumo.comEvidenciaSuficiente).toBe(1);
    expect(resumo.total).toBe(2);
  });

  it("uma única foto insuficiente não deixa o cômodo pronto", () => {
    const resumo = resumirEvidencias(vistoria([foto(1, 5)], [consolidada(1, "INSUFICIENTE")]));
    const sala = resumo.ambientes[0];
    expect(sala.situacao).toBe("INSUFICIENTE");
    expect(sala.insuficientes).toBe(1);
    expect(sala.suficientes).toBe(0);
    expect(resumo.comEvidenciaSuficiente).toBe(0);
    expect(resumo.comFotos).toBe(1);
  });

  it("análise concluída sem campo de qualidade fica desconhecida, não aprovada", () => {
    const resumo = resumirEvidencias(vistoria([foto(1, 5)]));
    const sala = resumo.ambientes[0];
    expect(sala.situacao).toBe("QUALIDADE_DESCONHECIDA");
    expect(sala.qualidadeDesconhecida).toBe(1);
    expect(resumo.comEvidenciaSuficiente).toBe(0);

    const semNivel = resumirEvidencias(vistoria([foto(1, 5)], [consolidada(1, null)]));
    expect(semNivel.ambientes[0].situacao).toBe("QUALIDADE_DESCONHECIDA");
  });

  it("análise incremental informa qualidade antes da análise consolidada", () => {
    const resumo = resumirEvidencias(vistoria([foto(1, 5), foto(2, 5)]), {
      1: incremental("INSUFICIENTE"),
      2: incremental("SUFICIENTE"),
    });
    const sala = resumo.ambientes[0];
    expect(sala.situacao).toBe("SUFICIENTE");
    expect(sala.suficientes).toBe(1);
    expect(sala.insuficientes).toBe(1);
  });

  it("foto em análise prevalece sobre o resultado parcial e não conta como suficiente", () => {
    const resumo = resumirEvidencias(
      vistoria([foto(1, 5, { statusAnalise: "PROCESSANDO" }), foto(2, 5, { statusAnalise: "PENDENTE" })]),
    );
    const sala = resumo.ambientes[0];
    expect(sala.situacao).toBe("EM_ANALISE");
    expect(sala.emAnalise).toBe(2);
    expect(sala.suficientes).toBe(0);
    expect(resumo.emAnalise).toBe(2);
  });

  it("status da análise incremental atualiza a foto ainda marcada como processando", () => {
    const resumo = resumirEvidencias(vistoria([foto(1, 5, { statusAnalise: "PROCESSANDO" })]), {
      1: incremental("SUFICIENTE"),
    });
    expect(resumo.ambientes[0].situacao).toBe("SUFICIENTE");
  });

  it("falha de análise sem foto suficiente pede nova tentativa", () => {
    const resumo = resumirEvidencias(vistoria([foto(1, 5, { statusAnalise: "FALHOU" })]));
    expect(resumo.ambientes[0].situacao).toBe("FALHA");
    expect(resumo.ambientes[0].falhas).toBe(1);
  });

  it("conta cobertura dirigida pela regra do roteiro, sem cobrir item em análise", () => {
    const base = vistoria([
      foto(1, 5, { categoria: "DETALHE", elementoAlvo: "PORTA" }),
      foto(2, 5, { categoria: "DETALHE", elementoAlvo: "JANELA_ESQUADRIA", statusAnalise: "PROCESSANDO" }),
      foto(3, 5, { categoria: "DETALHE", elementoAlvo: "PAREDES" }),
    ]);
    base.ambientes[0].elementosSugeridos = ["PORTA", "JANELA_ESQUADRIA", "PAREDES", "PISO_RODAPE", "TETO_FORRO"];
    base.ambientes[0].elementosDispensados = ["TETO_FORRO"];
    const resumo = resumirEvidencias(base, {
      1: incremental("SUFICIENTE", "CONCLUIDA", ["PORTA"]),
      3: incremental("INSUFICIENTE"),
    });
    expect(resumo.ambientes[0].itens).toEqual({ total: 5, cobertos: 1, dispensados: 1, emAnalise: 1, pendentes: 2 });
  });

  it("sem análise incremental o alvo enviado não conta como coberto", () => {
    const base = vistoria([foto(1, 5, { categoria: "DETALHE", elementoAlvo: "PORTA" })], [consolidada(1, "SUFICIENTE")]);
    base.ambientes[0].elementosSugeridos = ["PORTA"];
    expect(resumirEvidencias(base).ambientes[0].itens).toEqual({ total: 1, cobertos: 0, dispensados: 0, emAnalise: 0, pendentes: 1 });
  });

  it("separa visão geral de detalhe e ignora fotos sem cômodo", () => {
    const resumo = resumirEvidencias(
      vistoria(
        [foto(1, 5), foto(2, 5, { categoria: "DETALHE" }), foto(3, 5), foto(4, 5), foto(5, 5), foto(9, null)],
        [1, 2, 3, 4, 5].map((id) => consolidada(id, "SUFICIENTE")),
      ),
    );
    const sala = resumo.ambientes[0];
    expect(sala.enviadas).toBe(5);
    expect(sala.geraisEnviadas).toBe(4);
    expect(sala.detalhesEnviados).toBe(1);
    expect(resumo.ambientes[1].enviadas).toBe(0);
  });
});
