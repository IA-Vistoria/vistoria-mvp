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
    expect(screen.getByText(/comecei com 2 ambientes/i)).toBeDefined();
    expect(screen.getByRole("button", { name: "Adicionar ambiente" })).toBeDefined();
    await user.click(screen.getByRole("button", { name: "Adicionar Varanda" }));
    await user.click(screen.getByRole("button", { name: "Remover Sala" }));

    expect(screen.queryByDisplayValue("Sala")).toBeNull();
    expect(screen.getByDisplayValue("Varanda")).toBeDefined();

    await user.click(screen.getByRole("button", { name: "Começar vistoria com 2 ambientes" }));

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

  it("adiciona um ambiente manual e salva o nome pelo contrato atual", async () => {
    const user = userEvent.setup();
    render(<PlanoScreen vistoriaId={10} />);
    await screen.findByRole("heading", { name: "Plano da vistoria" });
    await user.click(screen.getByRole("button", { name: "Adicionar ambiente" }));
    await user.clear(screen.getByRole("textbox", { name: "Nome do ambiente 3" }));
    await user.type(screen.getByRole("textbox", { name: "Nome do ambiente 3" }), "Escritório");
    await user.click(screen.getByRole("button", { name: "Começar vistoria com 3 ambientes" }));
    expect(atualizarRoteiro).toHaveBeenCalledWith(10, expect.objectContaining({
      ambientes: [
        { id: 5, tipo: "SALA", nome: "Sala" },
        { id: 6, tipo: "QUARTO", nome: "Quarto" },
        { tipo: "OUTRO", nome: "Escritório" },
      ],
    }));
  });

  it("oferece quartos e banheiros no editor e numera ambientes repetidos", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue({
      ...vistoria(),
      ambientes: [
        ...vistoria().ambientes,
        { id: 7, tipo: "BANHEIRO", nome: "Banheiro", ordem: 2 },
      ],
    });
    const user = userEvent.setup();
    render(<PlanoScreen vistoriaId={10} />);
    await screen.findByRole("button", { name: "Adicionar ambiente" });

    await user.click(screen.getByRole("button", { name: "Adicionar Quarto" }));
    await user.click(screen.getByRole("button", { name: "Adicionar Banheiro" }));

    expect(screen.getByDisplayValue("Quarto 2")).toBeDefined();
    expect(screen.getByDisplayValue("Banheiro 2")).toBeDefined();
    await user.click(screen.getByRole("button", { name: "Começar vistoria com 5 ambientes" }));
    expect(atualizarRoteiro).toHaveBeenCalledWith(10, expect.objectContaining({
      ambientes: expect.arrayContaining([
        { tipo: "QUARTO", nome: "Quarto 2" },
        { tipo: "BANHEIRO", nome: "Banheiro 2" },
      ]),
    }));
  });

  it("oferece tipos corretos de sala, cozinha e escritório também para imóvel comercial", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue({
      ...vistoria(), tipoImovel: "COMERCIAL",
      ambientes: [{ id: 5, tipo: "OUTRO", nome: "Ambiente principal", ordem: 0 }],
    });
    const user = userEvent.setup();
    render(<PlanoScreen vistoriaId={10} />);
    await screen.findByRole("button", { name: "Adicionar ambiente" });
    await user.click(screen.getByRole("button", { name: "Adicionar Sala" }));
    await user.click(screen.getByRole("button", { name: "Adicionar Cozinha" }));
    await user.click(screen.getByRole("button", { name: "Adicionar Escritório" }));
    await user.click(screen.getByRole("button", { name: "Começar vistoria com 4 ambientes" }));
    expect(atualizarRoteiro).toHaveBeenCalledWith(10, expect.objectContaining({
      ambientes: [
        { id: 5, tipo: "OUTRO", nome: "Ambiente principal" },
        { tipo: "SALA", nome: "Sala" },
        { tipo: "COZINHA", nome: "Cozinha" },
        { tipo: "ESCRITORIO", nome: "Escritório" },
      ],
    }));
  });

  it("não promete agendamento e bloqueia remoção do único ambiente", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue({ ...vistoria(), ambientes: [vistoria().ambientes[0]] });
    render(<PlanoScreen vistoriaId={10} />);
    expect(await screen.findByRole("button", { name: "Remover Sala" })).toHaveProperty("disabled", true);
    expect(screen.getByRole("button", { name: "Salvar e sair" })).toBeDefined();
    expect(screen.queryByText("Salvar para o dia da chave")).toBeNull();
  });

  it("voltar com alterações não salvas pede confirmação e permite ficar", async () => {
    const confirmar = vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = userEvent.setup();
    render(<PlanoScreen vistoriaId={10} />);
    const campos = await screen.findAllByRole("textbox");
    await user.type(campos[0], " grande");
    await user.click(screen.getByRole("button", { name: "Voltar" }));
    expect(confirmar).toHaveBeenCalledWith("Descartar as alterações nos ambientes?");
    expect(router.back).not.toHaveBeenCalled();
    confirmar.mockRestore();
  });

  it("voltar sem alterações não pergunta", async () => {
    const confirmar = vi.spyOn(window, "confirm");
    const user = userEvent.setup();
    render(<PlanoScreen vistoriaId={10} />);
    await screen.findAllByRole("textbox");
    await user.click(screen.getByRole("button", { name: "Voltar" }));
    expect(confirmar).not.toHaveBeenCalled();
    expect(router.back).toHaveBeenCalled();
    confirmar.mockRestore();
  });

  it("orienta de forma neutra sobre o termo de recebimento, sem mandar assinar ou não assinar", async () => {
    render(<PlanoScreen vistoriaId={10} />);
    await screen.findByText("Importante");

    const texto = document.body.textContent ?? "";
    expect(texto).not.toMatch(/não assine|assine o termo/i);
    expect(texto).toMatch(/reúna as fotos e anotações/i);
    expect(texto).toMatch(/avaliação adequada/i);
  });
});
