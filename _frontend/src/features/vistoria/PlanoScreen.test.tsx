import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PlanoScreen } from "./PlanoScreen";
import { atualizarRoteiro, buscarVistoria } from "./vistoria-service";
import type { VistoriaResponse } from "./types";

const { router } = vi.hoisted(() => ({ router: { back: vi.fn(), push: vi.fn() } }));

vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("./vistoria-service", () => ({ buscarVistoria: vi.fn(), atualizarRoteiro: vi.fn() }));

function vistoria(): VistoriaResponse {
  return {
    id: 10,
    version: 3,
    clienteId: 1,
    status: "EM_RASCUNHO",
    endereco: "Rua Teste, 10",
    tipoImovel: "APARTAMENTO",
    ambientes: [
      { id: 5, tipo: "SALA", nome: "Sala", ordem: 0 },
      { id: 6, tipo: "QUARTO", nome: "Quarto", ordem: 1 },
    ],
    dataCriacao: "2026-10-08T10:00:00",
    dataConclusao: null,
    imagens: [],
    analiseIa: null,
    manifestacoes: [],
  };
}

describe("PlanoScreen", () => {
  beforeEach(() => {
    router.back.mockReset();
    router.push.mockReset();
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria());
    vi.mocked(atualizarRoteiro).mockResolvedValue(vistoria());
  });

  it("permite revisar os ambientes e salva o roteiro antes de iniciar", async () => {
    const user = userEvent.setup();
    render(<PlanoScreen vistoriaId={10} />);

    expect(await screen.findByRole("heading", { name: "Plano da vistoria" })).toBeDefined();
    expect(screen.getByText(/Revise os ambientes do imóvel/)).toBeDefined();
    await user.click(screen.getByRole("button", { name: "Adicionar Varanda" }));
    await user.click(screen.getByRole("button", { name: "Remover Sala" }));

    expect(screen.queryByDisplayValue("Sala")).toBeNull();
    expect(screen.getByDisplayValue("Varanda")).toBeDefined();

    await user.click(screen.getByRole("button", { name: "Começar a vistoria agora" }));

    expect(atualizarRoteiro).toHaveBeenCalledWith(10, {
      version: 3,
      tipoImovel: "APARTAMENTO",
      ambientes: [
        { id: 6, tipo: "QUARTO", nome: "Quarto" },
        { tipo: "VARANDA", nome: "Varanda" },
      ],
    });
    expect(router.push).toHaveBeenCalledWith("/imovel/10/ambientes");
  });
});
