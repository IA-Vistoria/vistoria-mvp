import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AmbientesScreen } from "./AmbientesScreen";
import { baixarIcs } from "./calendario";
import { alterarDadosVistoria, buscarVistoria, excluirVistoria } from "./vistoria-service";
import type { VistoriaResponse } from "./types";

const { router } = vi.hoisted(() => ({ router: { push: vi.fn(), replace: vi.fn() } }));

vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("./vistoria-service", () => ({ buscarVistoria: vi.fn(), submeterVistoria: vi.fn(), excluirVistoria: vi.fn(), alterarDadosVistoria: vi.fn() }));
vi.mock("./camera-permission", () => ({ hasCameraPermission: () => true, grantCameraPermission: vi.fn() }));
vi.mock("./calendario", () => ({ baixarIcs: vi.fn() }));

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
    router.replace.mockReset();
    vi.mocked(excluirVistoria).mockReset();
    vi.mocked(alterarDadosVistoria).mockReset();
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

  it("distingue próximo ambiente, análise pendente e concluído sem bloquear revisita", async () => {
    const user = userEvent.setup();
    vi.mocked(buscarVistoria).mockResolvedValue({
      ...vistoria(),
      ambientes: [
        ...vistoria().ambientes,
        { id: 7, tipo: "COZINHA", nome: "Cozinha", ordem: 2 },
      ],
      imagens: [{
        id: 11, ambienteId: 5, ambienteNome: "Sala", categoria: "VISAO_GERAL", protocoloItem: null,
        dataUpload: "2026-10-08T10:00:00", conteudoUrl: "/fotos/11", statusAnalise: "PROCESSANDO",
      }],
    });
    const { container } = render(<AmbientesScreen vistoriaId={10} />);
    const sala = await screen.findByRole("button", { name: "Revisitar Sala" });
    expect(sala.className).toContain("is-processing");
    const quarto = screen.getByRole("button", { name: "Fotografar Quarto 2" });
    expect(quarto.className).toContain("is-next");
    expect(screen.getByRole("button", { name: "Fotografar Cozinha" }).className).not.toContain("is-next");
    expect(container.querySelector(".environment-hero__action")?.textContent).toContain("Quarto 2");
    await user.click(sala);
    expect(router.push).toHaveBeenCalledWith("/imovel/10/captura/5");
  });

  it("mantém endereço longo dentro do destaque sem depender de texto fictício", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue({
      ...vistoria(), endereco: "Rua dos Ipês Amarelos, bloco de apartamentos da região central, 704",
    });
    render(<AmbientesScreen vistoriaId={10} />);
    expect(await screen.findByRole("heading", { name: /Rua dos Ipês Amarelos/ })).toBeDefined();
  });

  it("exclui a vistoria após confirmação e redireciona para a home com aviso", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    vi.mocked(excluirVistoria).mockResolvedValue(undefined);

    render(<AmbientesScreen vistoriaId={10} />);
    await screen.findByRole("heading", { name: "Ambientes" });

    const menuBtn = screen.getByRole("button", { name: "Mais opções" });
    await user.click(menuBtn);

    const excluirBtn = screen.getByRole("button", { name: "Excluir vistoria" });
    await user.click(excluirBtn);

    expect(confirmSpy).toHaveBeenCalledWith(
      "Tem certeza que deseja excluir esta vistoria? Todas as fotos e dados serão apagados."
    );
    expect(excluirVistoria).toHaveBeenCalledWith(10);
    expect(router.replace).toHaveBeenCalledWith("/?aviso=Vistoria%20exclu%C3%ADda");
    confirmSpy.mockRestore();
  });

  it("não exclui a vistoria quando a pessoa cancela a confirmação", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);
    vi.mocked(excluirVistoria).mockResolvedValue(undefined);

    render(<AmbientesScreen vistoriaId={10} />);
    await screen.findByRole("heading", { name: "Ambientes" });

    const menuBtn = screen.getByRole("button", { name: "Mais opções" });
    await user.click(menuBtn);

    const excluirBtn = screen.getByRole("button", { name: "Excluir vistoria" });
    await user.click(excluirBtn);

    expect(confirmSpy).toHaveBeenCalled();
    expect(excluirVistoria).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
    confirmSpy.mockRestore();
  });

  it("abre a folha de edição, altera o endereço com sucesso e atualiza na tela", async () => {
    const user = userEvent.setup();
    vi.mocked(alterarDadosVistoria).mockResolvedValue({
      ...vistoria(),
      version: 2,
      endereco: "Apto 802 · Novo Bloco",
    });

    render(<AmbientesScreen vistoriaId={10} />);
    await screen.findByRole("heading", { name: "Ambientes" });

    const editarBtn = screen.getByRole("button", { name: "Editar" });
    await user.click(editarBtn);

    expect(screen.getByRole("dialog")).toBeDefined();
    expect(screen.getByRole("heading", { name: "Editar endereço" })).toBeDefined();

    const input = screen.getByLabelText("Endereço");
    expect((input as HTMLInputElement).value).toBe("Apto 704 · Ed. Alvorada");

    await user.clear(input);
    await user.type(input, "Apto 802 · Novo Bloco");
    await user.click(screen.getByRole("button", { name: "Salvar" }));

    expect(alterarDadosVistoria).toHaveBeenCalledWith(10, {
      version: 1,
      endereco: "Apto 802 · Novo Bloco",
      dataVistoria: null,
    });

    expect(await screen.findByRole("heading", { name: "Apto 802 · Novo Bloco" })).toBeDefined();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("exibe link para editar ambientes direcionando para /imovel/{id}/plano", async () => {
    render(<AmbientesScreen vistoriaId={10} />);
    await screen.findByRole("heading", { name: "Ambientes" });

    const link = screen.getByRole("link", { name: "Editar ambientes" });
    expect(link.getAttribute("href")).toBe("/imovel/10/plano");
  });

  it("exibe botão de adicionar ao calendário no cabeçalho quando dataVistoria for futura", async () => {
    const user = userEvent.setup();
    const dataFutura = new Date(Date.now() + 86400000 * 2).toISOString();
    vi.mocked(buscarVistoria).mockResolvedValue({
      ...vistoria(),
      dataVistoria: dataFutura,
    });

    render(<AmbientesScreen vistoriaId={10} />);
    const calBtn = await screen.findByRole("button", { name: "Adicionar ao calendário" });
    expect(calBtn).toBeDefined();

    await user.click(calBtn);
    expect(baixarIcs).toHaveBeenCalledWith({
      id: 10,
      endereco: "Apto 704 · Ed. Alvorada",
      inicio: dataFutura,
    });
  });
});
