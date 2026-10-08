import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ImovelNovoScreen } from "./ImovelNovoScreen";
import { criarVistoria } from "./vistoria-service";
import type { VistoriaResponse } from "./types";

const { back, push } = vi.hoisted(() => ({ back: vi.fn(), push: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ back, push }),
}));
vi.mock("@/lib/auth", () => ({ getSession: () => ({ nome: "Carla Dias", perfil: "ROLE_CLIENTE" }) }));

vi.mock("./vistoria-service", () => ({
  criarVistoria: vi.fn(),
}));

describe("ImovelNovoScreen", () => {
  beforeEach(() => {
    back.mockReset();
    push.mockReset();
    vi.mocked(criarVistoria).mockReset();
    vi.mocked(criarVistoria).mockResolvedValue({ id: 21 } as VistoriaResponse);
  });

  it("reúne imóvel, cliente e planta numa única folha V1 sem prometer funções ausentes", async () => {
    render(<ImovelNovoScreen />);

    expect(screen.getByRole("main").classList.contains("new-inspection")).toBe(true);
    expect(screen.getByRole("heading", { name: "Nova vistoria" })).toBeDefined();
    expect(screen.getByLabelText("Imóvel")).toBeDefined();
    expect(screen.getByText("Carla Dias")).toBeDefined();
    expect(screen.getByText(/leitura automática do memorial ainda está em construção/i)).toBeDefined();
    expect(screen.getByRole("button", { name: "Criar vistoria" })).toHaveProperty("disabled", true);
    expect(screen.queryByRole("button", { name: "Continuar" })).toBeNull();
  });

  it("cria a vistoria pela API atual e abre o roteiro editável", async () => {
    const user = userEvent.setup();
    render(<ImovelNovoScreen />);

    await user.type(screen.getByLabelText("Imóvel"), "Rua A, 10");
    await user.click(screen.getByRole("button", { name: "Criar vistoria" }));
    expect(criarVistoria).toHaveBeenCalledWith({
      endereco: "Rua A, 10", tipoImovel: "APARTAMENTO",
      ambientes: expect.arrayContaining([{ tipo: "SALA", nome: "Sala" }, { tipo: "COZINHA", nome: "Cozinha" }]),
    });
    expect(push).toHaveBeenCalledWith("/imovel/21/plano");
  });
});
