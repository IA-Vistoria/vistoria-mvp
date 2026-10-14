import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api";
import { classificarErroLeitura, destinoPorEstado } from "./jornada-vistoria";

describe("destinoPorEstado", () => {
  it("rascunho em gerando volta aos ambientes sem submeter", () => {
    expect(destinoPorEstado(7, "EM_RASCUNHO", "gerando")).toBe("/imovel/7/ambientes");
    expect(destinoPorEstado(7, "EM_RASCUNHO", "checklist")).toBe("/imovel/7/ambientes");
  });

  it("formalizado em captura, ambientes ou plano vai para a leitura do relatório", () => {
    for (const etapa of ["captura", "ambientes", "plano", "gerando"] as const) {
      expect(destinoPorEstado(7, "RELATORIO_DISPONIVEL", etapa)).toBe("/imovel/7/relatorio");
    }
  });

  it("análise em andamento leva ao acompanhamento", () => {
    expect(destinoPorEstado(7, "AGUARDANDO_IA", "checklist")).toBe("/imovel/7/gerando");
    expect(destinoPorEstado(7, "AGUARDANDO_IA", "captura")).toBe("/imovel/7/gerando");
  });

  it("revisão pendente em etapa de fotos ou gerando vai ao checklist", () => {
    expect(destinoPorEstado(7, "REVISAO_PENDENTE", "captura")).toBe("/imovel/7/checklist");
    expect(destinoPorEstado(7, "REVISAO_PENDENTE", "gerando")).toBe("/imovel/7/checklist");
  });

  it("mantém rotas compatíveis com o estado", () => {
    expect(destinoPorEstado(7, "EM_RASCUNHO", "captura")).toBeNull();
    expect(destinoPorEstado(7, "AGUARDANDO_IA", "gerando")).toBeNull();
    expect(destinoPorEstado(7, "FALHA_IA", "gerando")).toBeNull();
    expect(destinoPorEstado(7, "FALHA_IA", "ambientes")).toBeNull();
    expect(destinoPorEstado(7, "REVISAO_PENDENTE", "relatorio")).toBeNull();
    expect(destinoPorEstado(7, "RELATORIO_DISPONIVEL", "verificacao")).toBeNull();
    expect(destinoPorEstado(7, "RELATORIO_DISPONIVEL", "checklist")).toBeNull();
  });
});

function erro(status: number) {
  return new ApiError({ type: "about:blank", title: "x", status, detail: `detalhe ${status}` });
}

describe("classificarErroLeitura", () => {
  it("sessão expirada não oferece tentar de novo", () => {
    expect(classificarErroLeitura(erro(401))).toMatchObject({ tipo: "sessao", podeTentarDeNovo: false });
  });

  it("403 e 404 não oferecem retry infinito", () => {
    expect(classificarErroLeitura(erro(403))).toMatchObject({ tipo: "sem_acesso", podeTentarDeNovo: false });
    expect(classificarErroLeitura(erro(404))).toMatchObject({ tipo: "nao_encontrado", podeTentarDeNovo: false });
  });

  it("falha temporária ou de rede permite tentar de novo", () => {
    expect(classificarErroLeitura(erro(503))).toMatchObject({ tipo: "temporario", podeTentarDeNovo: true, descricao: "detalhe 503" });
    expect(classificarErroLeitura(new TypeError("Failed to fetch"))).toMatchObject({ tipo: "temporario", podeTentarDeNovo: true });
  });
});
