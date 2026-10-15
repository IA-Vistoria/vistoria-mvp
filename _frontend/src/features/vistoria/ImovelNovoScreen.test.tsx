import { render, screen, within } from "@testing-library/react";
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

  it("coleta só dados do imóvel e deixa os ambientes para o plano", async () => {
    render(<ImovelNovoScreen />);

    expect(screen.getByRole("main").classList.contains("new-inspection")).toBe(true);
    expect(screen.getByRole("heading", { name: "Nova vistoria" })).toBeDefined();
    expect(screen.getByLabelText("Endereço do imóvel")).toBeDefined();
    expect(screen.queryByText("Cliente")).toBeNull();
    expect(screen.queryByText(/memorial/i)).toBeNull();
    expect(screen.queryByText(/em breve/i)).toBeNull();
    expect(screen.queryByRole("button", { name: "Aumentar quartos" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Sacada" })).toBeNull();
    expect(screen.queryByText("Planta")).toBeNull();
    expect(screen.getByRole("button", { name: "Montar plano da vistoria" })).toHaveProperty("disabled", true);
    expect(screen.queryByRole("button", { name: "Continuar" })).toBeNull();
  });

  it("cria apartamento com roteiro inicial enxuto e abre o editor único", async () => {
    const user = userEvent.setup();
    render(<ImovelNovoScreen />);

    await user.type(screen.getByLabelText("Endereço do imóvel"), "Rua A, 10");
    await user.click(screen.getByRole("button", { name: "Montar plano da vistoria" }));
    expect(criarVistoria).toHaveBeenCalledWith({
      endereco: "Rua A, 10", tipoImovel: "APARTAMENTO",
      dataVistoria: null,
      ambientes: [
        { tipo: "SALA", nome: "Sala" },
        { tipo: "COZINHA", nome: "Cozinha" },
        { tipo: "QUARTO", nome: "Quarto" },
        { tipo: "BANHEIRO", nome: "Banheiro" },
        { tipo: "ENTRADA", nome: "Hall de entrada" },
      ],
    });
    expect(push).toHaveBeenCalledWith("/imovel/21/plano");
  });

  it("não impõe quartos e cozinha a um imóvel comercial", async () => {
    const user = userEvent.setup();
    render(<ImovelNovoScreen />);
    await user.type(screen.getByLabelText("Endereço do imóvel"), "Loja Central");
    await user.selectOptions(screen.getByLabelText("Tipo de imóvel"), "COMERCIAL");
    await user.click(screen.getByRole("button", { name: "Montar plano da vistoria" }));

    expect(criarVistoria).toHaveBeenCalledWith({
      endereco: "Loja Central", tipoImovel: "COMERCIAL",
      dataVistoria: null,
      ambientes: [{ tipo: "OUTRO", nome: "Ambiente principal" }],
    });
  });

  it("envia data e hora da vistoria convertida para ISO no horário de São Paulo", async () => {
    const user = userEvent.setup();
    render(<ImovelNovoScreen />);
    await user.type(screen.getByLabelText("Endereço do imóvel"), "Apto 202");
    await user.type(
      screen.getByLabelText("Data e hora agendadas para a vistoria (opcional)"),
      "2026-10-15T10:30",
    );
    await user.click(screen.getByRole("button", { name: "Montar plano da vistoria" }));

    expect(criarVistoria).toHaveBeenCalledWith(
      expect.objectContaining({
        endereco: "Apto 202",
        // 10:30 em São Paulo (UTC-3), seja qual for o fuso do aparelho: é como o app exibe depois.
        dataVistoria: "2026-10-15T13:30:00.000Z",
      }),
    );
  });

  it("agenda pela faixa de dias e horários", async () => {
    const user = userEvent.setup();
    render(<ImovelNovoScreen />);
    await user.type(screen.getByLabelText("Endereço do imóvel"), "Apto 303");
    const dias = within(screen.getByRole("group", { name: "Dia da vistoria" })).getAllByRole("button");
    await user.click(dias[1]);
    await user.click(screen.getByRole("button", { name: "14:00" }));
    await user.click(screen.getByRole("button", { name: "Montar plano da vistoria" }));

    const enviado = vi.mocked(criarVistoria).mock.calls.at(-1)?.[0];
    expect(enviado?.dataVistoria).toMatch(/T17:00:00\.000Z$/);
  });
});
