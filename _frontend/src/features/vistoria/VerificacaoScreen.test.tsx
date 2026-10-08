import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { VerificacaoScreen } from "./VerificacaoScreen";
import { buscarVistoria } from "./vistoria-service";
import type { VistoriaResponse } from "./types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("./vistoria-service", () => ({ buscarVistoria: vi.fn(), buscarEvidenciaUrl: vi.fn(), revisarAchado: vi.fn(), concluirRelatorio: vi.fn() }));

function vistoria(): VistoriaResponse {
  return {
    id: 10, version: 2, clienteId: 1, status: "REVISAO_PENDENTE", endereco: "Apto 704", tipoImovel: "APARTAMENTO",
    ambientes: [{ id: 5, tipo: "SALA", nome: "Sala", ordem: 0 }], dataCriacao: "2026-10-08T10:00:00", dataConclusao: null,
    imagens: [], analiseIa: { version: 1, execucao: null, imagens: [], ambientes: [], resultadoGeral: "APROVADO", motivoResultadoGeral: null }, manifestacoes: [],
  };
}

describe("VerificacaoScreen", () => {
  beforeEach(() => vi.mocked(buscarVistoria).mockResolvedValue(vistoria()));

  it("usa a superfície clara da verificação guiada", async () => {
    render(<VerificacaoScreen vistoriaId={10} />);
    expect(await screen.findByRole("heading", { name: "Verificação guiada" })).toBeDefined();
    expect(screen.getByRole("main").classList.contains("verification-screen")).toBe(true);
  });
});
