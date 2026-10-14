import { describe, expect, it } from "vitest";
import { classificarVistorias, isAgendada, formatarCartaoProxima } from "./classificacao";
import type { VistoriaResponse } from "@/features/vistoria/types";

function mockVistoria(partial: Partial<VistoriaResponse>): VistoriaResponse {
  return {
    id: 1,
    version: 1,
    clienteId: 1,
    status: "EM_RASCUNHO",
    endereco: "Rua Exemplo, 100",
    tipoImovel: "APARTAMENTO",
    ambientes: [],
    dataCriacao: "2026-10-01T10:00:00Z",
    dataConclusao: null,
    imagens: [],
    analiseIa: null,
    manifestacoes: [],
    dataVistoria: null,
    ...partial,
  };
}

describe("classificação de vistorias (AG2)", () => {
  const agora = new Date("2026-10-10T12:00:00Z");

  it("classifica como agendada quando EM_RASCUNHO, sem fotos e com dataVistoria no futuro", () => {
    const v = mockVistoria({
      dataVistoria: "2026-10-14T10:00:00Z",
      status: "EM_RASCUNHO",
      imagens: [],
    });
    expect(isAgendada(v, agora)).toBe(true);
  });

  it("vira ativa quando dataVistoria está no passado", () => {
    const v = mockVistoria({
      dataVistoria: "2026-10-09T10:00:00Z",
      status: "EM_RASCUNHO",
      imagens: [],
    });
    expect(isAgendada(v, agora)).toBe(false);
  });

  it("vira ativa quando já possui fotos, mesmo com dataVistoria no futuro", () => {
    const v = mockVistoria({
      dataVistoria: "2026-10-15T10:00:00Z",
      status: "EM_RASCUNHO",
      imagens: [
        {
          id: 1,
          ambienteId: 10,
          ambienteNome: "Sala",
          categoria: "VISAO_GERAL",
          protocoloItem: null,
          dataUpload: "2026-10-10T10:00:00Z",
          conteudoUrl: "/foto.jpg",
          statusAnalise: "PENDENTE",
        },
      ],
    });
    expect(isAgendada(v, agora)).toBe(false);
  });

  it("vira ativa quando status não é EM_RASCUNHO (ex: AGUARDANDO_IA)", () => {
    const v = mockVistoria({
      dataVistoria: "2026-10-15T10:00:00Z",
      status: "AGUARDANDO_IA",
      imagens: [],
    });
    expect(isAgendada(v, agora)).toBe(false);
  });

  it("separa em grupos ativas e agendadas sem repetição e seleciona a próxima mais próxima", () => {
    const v1 = mockVistoria({ id: 1, endereco: "Ativa 1", status: "EM_RASCUNHO", dataVistoria: null });
    const v2 = mockVistoria({ id: 2, endereco: "Agendada longe", dataVistoria: "2026-10-25T15:00:00Z" });
    const v3 = mockVistoria({ id: 3, endereco: "Agendada perto", dataVistoria: "2026-10-14T13:00:00Z" });

    const resultado = classificarVistorias([v1, v2, v3], agora);

    expect(resultado.ativas.map((v) => v.id)).toEqual([1]);
    expect(resultado.agendadas.map((v) => v.id)).toEqual([3, 2]);
    expect(resultado.proxima?.id).toBe(3);
  });

  it("formata linha do cartão de próxima vistoria", () => {
    // 2026-10-14T13:00:00Z -> em America/Sao_Paulo (UTC-3) é 14/10 às 10:00
    const info = formatarCartaoProxima("2026-10-14T13:00:00Z");
    expect(info.dia).toBe("14");
    expect(info.mes.toLowerCase()).toContain("out");
    // dataVistoria é o agendamento da vistoria, não a entrega efetiva.
    expect(info.linha).toMatch(/14\s+out.*vistoria agendada às 10:00/i);
    expect(info.linha).not.toMatch(/entrega/i);
  });
});
