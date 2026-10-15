import { describe, expect, it } from "vitest";

import { resumirProgressoJornada } from "./progresso-jornada";
import type { Apontamento, ImagemVistoria, RevisaoAchado, VistoriaResponse, VistoriaStatus } from "./types";

function foto(id: number, ambienteId: number, categoria: ImagemVistoria["categoria"] = "VISAO_GERAL"): ImagemVistoria {
  return {
    id, ambienteId, ambienteNome: null, categoria, protocoloItem: null, dataUpload: "2026-10-14T10:00:00",
    conteudoUrl: `/fotos/${id}`, statusAnalise: "CONCLUIDA",
  };
}

function apontamento(id: number, respondido: boolean, decisao: string | null = null): Apontamento {
  return {
    id: `a-${id}-0`, ambienteId: 1, ambienteNome: "Sala", elemento: "PAREDES", defeito: "TRINCA_FISSURA", titulo: "Paredes",
    gravidade: "MEDIA", confianca: "ALTA", representante: { imagemId: id, indiceAchado: 0 },
    membros: [{ imagemId: id, indiceAchado: 0 }], fotos: [id], respondido, decisao,
  };
}

function manifestacao(imagemId: number, decisao: RevisaoAchado["decisao"], contexto: string | null = null): RevisaoAchado {
  return { imagemId, indiceAchado: 0, decisao, contexto, tipoCorrigido: null, revisadoEm: "2026-10-14T11:00:00" };
}

function vistoria(opcoes: {
  ambientes?: number; imagens?: ImagemVistoria[]; status?: VistoriaStatus; apontamentos?: Apontamento[];
  manifestacoes?: RevisaoAchado[]; qualidade?: Record<number, "SUFICIENTE" | "INSUFICIENTE">;
} = {}): VistoriaResponse {
  const { ambientes = 5, imagens = [], status = "EM_RASCUNHO", apontamentos = [], manifestacoes = [], qualidade = {} } = opcoes;
  return {
    id: 1, version: 1, clienteId: 1, status, endereco: "Apto 1", tipoImovel: "APARTAMENTO",
    ambientes: Array.from({ length: ambientes }, (_, i) => ({ id: i + 1, tipo: "SALA" as const, nome: `Ambiente ${i + 1}`, ordem: i })),
    dataCriacao: "2026-10-14T09:00:00", dataConclusao: null, imagens,
    analiseIa: Object.keys(qualidade).length ? {
      version: 2, execucao: null, ambientes: [], resultadoGeral: null, motivoResultadoGeral: null,
      imagens: imagens.map((imagem) => ({
        imagemId: imagem.id, storagePath: null, identificadorAnalise: null, ambiente: null, resumoGeral: null, limitacoes: [],
        orientacaoNovaCaptura: null, achados: [],
        qualidade: qualidade[imagem.id] ? { utilizavel: qualidade[imagem.id] === "SUFICIENTE", nivel: qualidade[imagem.id], problemas: [] } : null,
      })),
    } : null,
    manifestacoes, apontamentos,
  };
}

describe("resumirProgressoJornada", () => {
  it("conta ambientes com foto em vez de inventar um percentual", () => {
    const progresso = resumirProgressoJornada(vistoria({ imagens: [foto(1, 1)] }));

    expect(progresso.resumo).toBe("1 de 5 ambientes com foto");
    expect(progresso.ambientesComFoto).toBe(1);
    expect(progresso.ambientesTotal).toBe(5);
  });

  it("singular, plural e roteiro sem ambientes", () => {
    expect(resumirProgressoJornada(vistoria({ ambientes: 1, imagens: [foto(1, 1)] })).resumo).toBe("1 de 1 ambiente com foto");
    expect(resumirProgressoJornada(vistoria({ ambientes: 2 })).resumo).toBe("0 de 2 ambientes com foto");
    const vazio = resumirProgressoJornada(vistoria({ ambientes: 0 }));
    expect(vazio.resumo).toBe("Nenhum ambiente no roteiro");
    expect(vazio.ambientesComFoto).toBe(0);
  });

  it("uma foto insuficiente conta como foto, mas não como foto aproveitável", () => {
    const progresso = resumirProgressoJornada(vistoria({
      ambientes: 2, imagens: [foto(1, 1), foto(2, 2)], status: "REVISAO_PENDENTE", qualidade: { 1: "INSUFICIENTE", 2: "SUFICIENTE" },
    }));

    expect(progresso.ambientesComFoto).toBe(2);
    expect(progresso.ambientesComFotosAproveitaveis).toBe(1);
  });

  it("só detalhe, sem visão geral, não conta como ambiente com foto", () => {
    expect(resumirProgressoJornada(vistoria({ imagens: [foto(1, 1, "DETALHE")] })).ambientesComFoto).toBe(0);
  });

  it("separa respostas registradas de confirmados, contestados, com contexto e não avaliados", () => {
    const progresso = resumirProgressoJornada(vistoria({
      status: "REVISAO_PENDENTE", imagens: [foto(1, 1), foto(2, 1), foto(3, 1), foto(4, 1), foto(5, 1)],
      apontamentos: [
        apontamento(1, true, "CONCORDO"), apontamento(2, true, "CONTESTO"), apontamento(3, true, "CONTEXTO_ADICIONAL"),
        apontamento(4, true, "CONTEXTO_ADICIONAL"), apontamento(5, false),
      ],
      manifestacoes: [
        manifestacao(1, "CONCORDO"), manifestacao(2, "CONTESTO", "Sombra"),
        manifestacao(3, "CONTEXTO_ADICIONAL", "Veio assim da loja"),
        manifestacao(4, "CONTEXTO_ADICIONAL", "Não consigo avaliar agora no local."),
      ],
    }));

    expect(progresso.pontosParaConferir).toBe(5);
    expect(progresso.respostasRegistradas).toBe(4);
    expect(progresso.confirmados).toBe(1);
    expect(progresso.contestados).toBe(1);
    expect(progresso.comContexto).toBe(1);
    expect(progresso.naoAvaliados).toBe(1);
  });

  it("nomeia a etapa pelo estado, inclusive formalizado e parcial", () => {
    const etapa = (status: VistoriaStatus) => resumirProgressoJornada(vistoria({ status })).rotuloEtapa;

    expect(etapa("EM_RASCUNHO")).toBe("Fotografar");
    expect(etapa("AGUARDANDO_IA")).toBe("Analisar");
    expect(etapa("FALHA_IA")).toBe("Analisar");
    expect(etapa("REVISAO_PENDENTE")).toBe("Verificar");
    expect(etapa("RELATORIO_DISPONIVEL")).toBe("Relatório pronto");
  });

  it("nenhum texto do resumo é percentual nem sugere aprovação", () => {
    const casos = [
      vistoria({ ambientes: 3, imagens: [foto(1, 1), foto(2, 2), foto(3, 3)], status: "RELATORIO_DISPONIVEL" }),
      vistoria({ ambientes: 0 }),
      vistoria({ ambientes: 4, imagens: [foto(1, 1)], status: "REVISAO_PENDENTE", qualidade: { 1: "INSUFICIENTE" } }),
    ];
    for (const caso of casos) {
      const progresso = resumirProgressoJornada(caso);
      expect(`${progresso.resumo} ${progresso.rotuloEtapa}`).not.toMatch(/%|100|aprovad|completo/i);
    }
  });
});
