import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api";
import { AmbientesScreen } from "./AmbientesScreen";
import { baixarIcs } from "./calendario";
import { alterarDadosVistoria, buscarAnalisesAmbiente, buscarVistoria, excluirVistoria } from "./vistoria-service";
import type { VistoriaResponse } from "./types";

const { router } = vi.hoisted(() => ({ router: { push: vi.fn(), replace: vi.fn() } }));

vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("./vistoria-service", () => ({ buscarVistoria: vi.fn(), buscarAnalisesAmbiente: vi.fn(), submeterVistoria: vi.fn(), excluirVistoria: vi.fn(), alterarDadosVistoria: vi.fn() }));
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
    vi.mocked(buscarAnalisesAmbiente).mockReset();
    vi.mocked(buscarAnalisesAmbiente).mockResolvedValue([]);
  });

  function comFotoConcluida(): VistoriaResponse {
    return {
      ...vistoria(),
      imagens: [{
        id: 11, ambienteId: 5, ambienteNome: "Sala", categoria: "VISAO_GERAL", protocoloItem: null,
        dataUpload: "2026-10-08T10:00:00", conteudoUrl: "/fotos/11", statusAnalise: "CONCLUIDA",
      }],
    };
  }

  it("entrar no ambiente nunca pede câmera: consultar e usar galeria independem do aviso", async () => {
    window.sessionStorage.clear();
    const user = userEvent.setup();
    vi.mocked(buscarVistoria).mockResolvedValue(comFotoConcluida());
    render(<AmbientesScreen vistoriaId={10} />);
    await user.click(await screen.findByRole("button", { name: "Revisitar Sala" }));
    expect(router.push).toHaveBeenCalledWith("/imovel/10/captura/5");
    await user.click(screen.getByRole("button", { name: "Fotografar Quarto 2" }));
    expect(router.push).toHaveBeenCalledWith("/imovel/10/captura/6");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByText(/Posso usar a câmera/)).toBeNull();
  });

  it("ambiente com única foto insuficiente não aparece como pronto", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(comFotoConcluida());
    vi.mocked(buscarAnalisesAmbiente).mockResolvedValue([
      { imagemId: 11, analise: { statusAnalise: "CONCLUIDA", resumoGeral: null, qualidade: "INSUFICIENTE", achados: [] } },
    ]);
    render(<AmbientesScreen vistoriaId={10} />);
    expect(await screen.findByText("refazer foto")).toBeDefined();
    const sala = screen.getByRole("button", { name: "Refazer foto em Sala" });
    expect(sala.className).not.toContain("is-complete");
    expect(buscarAnalisesAmbiente).toHaveBeenCalledWith(10, 5);
  });

  it("ambiente com foto suficiente aparece como concluído", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(comFotoConcluida());
    vi.mocked(buscarAnalisesAmbiente).mockResolvedValue([
      { imagemId: 11, analise: { statusAnalise: "CONCLUIDA", resumoGeral: null, qualidade: "SUFICIENTE", achados: [] } },
    ]);
    render(<AmbientesScreen vistoriaId={10} />);
    const sala = await screen.findByRole("button", { name: "Revisitar Sala" });
    await vi.waitFor(() => expect(sala.className).toContain("is-complete"));
  });

  it("ambiente suficiente informa itens do checklist registrados com denominador", async () => {
    const base = comFotoConcluida();
    base.ambientes[0].elementosSugeridos = ["PORTA", "PAREDES", "PISO_RODAPE"];
    base.ambientes[0].elementosDispensados = ["PISO_RODAPE"];
    base.imagens.push({ ...base.imagens[0], id: 12, categoria: "DETALHE", elementoAlvo: "PORTA" });
    vi.mocked(buscarVistoria).mockResolvedValue(base);
    vi.mocked(buscarAnalisesAmbiente).mockResolvedValue([
      { imagemId: 11, analise: { statusAnalise: "CONCLUIDA", resumoGeral: null, qualidade: "SUFICIENTE", achados: [], elementosVisiveis: ["PORTA", "PAREDES"] } },
      { imagemId: 12, analise: { statusAnalise: "CONCLUIDA", resumoGeral: null, qualidade: "SUFICIENTE", achados: [], elementosVisiveis: ["PORTA"] } },
    ]);
    render(<AmbientesScreen vistoriaId={10} />);
    // A visão geral (foto 11) vê porta e paredes, mas só a foto de detalhe da porta registra item.
    expect(await screen.findByText("1 de 2 itens registrados")).toBeDefined();
  });

  it("sem qualidade conhecida o ambiente mostra foto enviada, não concluído", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(comFotoConcluida());
    vi.mocked(buscarAnalisesAmbiente).mockRejectedValue(new Error("offline"));
    render(<AmbientesScreen vistoriaId={10} />);
    const sala = await screen.findByRole("button", { name: "Revisitar Sala" });
    expect(await screen.findByText("foto enviada")).toBeDefined();
    expect(sala.className).not.toContain("is-complete");
  });

  it("com todos os ambientes fotografados não afirma fotos prontas quando há insuficiência", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue({
      ...comFotoConcluida(),
      imagens: [
        ...comFotoConcluida().imagens,
        { id: 12, ambienteId: 6, ambienteNome: "Quarto 2", categoria: "VISAO_GERAL", protocoloItem: null,
          dataUpload: "2026-10-08T10:01:00", conteudoUrl: "/fotos/12", statusAnalise: "CONCLUIDA" },
      ],
    });
    vi.mocked(buscarAnalisesAmbiente).mockImplementation(async (_v, ambienteId) => [
      { imagemId: ambienteId === 5 ? 11 : 12,
        analise: { statusAnalise: "CONCLUIDA", resumoGeral: null, qualidade: ambienteId === 5 ? "INSUFICIENTE" : "SUFICIENTE", achados: [] } },
    ]);
    render(<AmbientesScreen vistoriaId={10} />);
    expect(await screen.findByText("1 ambiente precisa de nova foto")).toBeDefined();
    expect(screen.queryByText("Fotos prontas para análise")).toBeNull();
  });

  it("mostra o painel v1 com contagem, etapas e grade de ambientes, sem percentual", async () => {
    render(<AmbientesScreen vistoriaId={10} />);

    expect(await screen.findByRole("heading", { name: "Ambientes" })).toBeDefined();
    expect(screen.getByText("0 de 2")).toBeDefined();
    expect(screen.getAllByText("0/2").length).toBeGreaterThan(0);
    expect(screen.queryByText(/%/)).toBeNull();
    expect(screen.getByText("Etapa 1 de 4")).toBeDefined();
    expect(screen.getByText("Fotografar")).toBeDefined();
    expect(screen.getByRole("button", { name: "Fotografar Sala" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Fotografar Quarto 2" })).toBeDefined();
    // V3-3: cada cartão traz o ícone com o tom do ambiente (identidade, não estado).
    expect(screen.getByRole("button", { name: "Fotografar Sala" }).querySelector(".ambiente-icone--sala")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Fotografar Quarto 2" }).querySelector(".ambiente-icone--quarto")).not.toBeNull();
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

  it("falha temporária de leitura permite tentar de novo e voltar", async () => {
    vi.mocked(buscarVistoria)
      .mockRejectedValueOnce(new ApiError({ type: "about:blank", title: "x", status: 503, detail: "Serviço indisponível." }))
      .mockResolvedValueOnce(vistoria());
    const user = userEvent.setup();
    render(<AmbientesScreen vistoriaId={10} />);
    expect(await screen.findByText("Serviço indisponível.")).toBeDefined();
    expect(screen.getByRole("link", { name: "Voltar ao início" })).toBeDefined();
    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByRole("heading", { name: "Ambientes" })).toBeDefined();
  });

  it("vistoria em revisão abre o checklist em vez dos ambientes", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue({ ...vistoria(), status: "REVISAO_PENDENTE" });
    render(<AmbientesScreen vistoriaId={10} />);
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith("/imovel/10/checklist"));
  });

  it("a ação principal diz qual ambiente continua, sem artigo nem preposição por gênero", async () => {
    render(<AmbientesScreen vistoriaId={10} />);

    expect(await screen.findByRole("button", { name: "Continuar: Sala" })).toBeDefined();
    expect(screen.queryByRole("button", { name: /Continuar no/ })).toBeNull();
  });
});
