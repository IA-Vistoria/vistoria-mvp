import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AmbientesScreen } from "./AmbientesScreen";
import { buscarVistoria } from "./vistoria-service";
import type { VistoriaResponse } from "./types";

const { router } = vi.hoisted(() => ({ router: { push: vi.fn() } }));

vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("./vistoria-service", () => ({ buscarVistoria: vi.fn(), submeterVistoria: vi.fn() }));
vi.mock("./camera-permission", () => ({ hasCameraPermission: () => true, grantCameraPermission: vi.fn() }));

function vistoria(): VistoriaResponse {
  return {
    id: 10,
    version: 1,
    clienteId: 1,
    status: "EM_RASCUNHO",
    endereco: "Apto 704 · Ed. Alvorada",
    tipoImovel: "APARTAMENTO",
    ambientes: [
      { id: 5, tipo: "SALA", nome: "Sala", ordem: 0 },
      { id: 6, tipo: "QUARTO", nome: "Quarto 2", ordem: 1 },
    ],
    dataCriacao: "2026-10-08T10:00:00",
    dataConclusao: null,
    imagens: [],
    analiseIa: null,
    manifestacoes: [],
  };
}

describe("AmbientesScreen", () => {
  beforeEach(() => {
    router.push.mockReset();
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria());
  });

  it("mostra o painel v1 com percentual, etapas e grade de ambientes", async () => {
    render(<AmbientesScreen vistoriaId={10} />);

    expect(await screen.findByRole("heading", { name: "Ambientes" })).toBeDefined();
    expect(screen.getByText("0 de 2")).toBeDefined();
    expect(screen.getByText("Etapa 1 de 4")).toBeDefined();
    expect(screen.getByText("Fotografar")).toBeDefined();
    expect(screen.getByRole("button", { name: "Fotografar Sala" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Fotografar Quarto 2" })).toBeDefined();
  });
});
