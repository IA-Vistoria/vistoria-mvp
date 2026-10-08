import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RelatorioScreen } from "./RelatorioScreen";
import { buscarVistoria } from "./vistoria-service";
import type { VistoriaResponse } from "./types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("./vistoria-service", () => ({ buscarVistoria: vi.fn(), baixarRelatorioPdf: vi.fn(), concluirRelatorio: vi.fn() }));

function vistoria(): VistoriaResponse {
  return {
    id: 10, version: 3, clienteId: 1, status: "RELATORIO_DISPONIVEL", endereco: "Apto 704 · Ed. Alvorada", tipoImovel: "APARTAMENTO",
    ambientes: [{ id: 5, tipo: "SALA", nome: "Sala", ordem: 0 }], dataCriacao: "2026-10-08T10:00:00", dataConclusao: "2026-10-08T11:00:00",
    imagens: [{ id: 8, ambienteId: 5, ambienteNome: "Sala", categoria: "VISAO_GERAL", protocoloItem: null, dataUpload: "2026-10-08T10:01:00", conteudoUrl: "/imagem/8", statusAnalise: "CONCLUIDA" }],
    analiseIa: { version: 1, execucao: null, imagens: [], ambientes: [], resultadoGeral: "APROVADO", motivoResultadoGeral: null }, manifestacoes: [],
  };
}

describe("RelatorioScreen", () => {
  beforeEach(() => vi.mocked(buscarVistoria).mockResolvedValue(vistoria()));

  it("apresenta o relatório pronto no card editorial do v1", async () => {
    render(<RelatorioScreen vistoriaId={10} />);
    expect(await screen.findByRole("heading", { name: "Relatório pronto" })).toBeDefined();
    expect(screen.getByRole("main").classList.contains("report-screen")).toBe(true);
    expect(screen.getByText("foto")).toBeDefined();
  });
});
