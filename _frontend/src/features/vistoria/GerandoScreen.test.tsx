import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api";
import { GerandoScreen } from "./GerandoScreen";
import { buscarVistoria, submeterVistoria } from "./vistoria-service";
import type { VistoriaResponse, VistoriaStatus } from "./types";

const { router } = vi.hoisted(() => ({ router: { replace: vi.fn(), push: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("./vistoria-service", () => ({ buscarVistoria: vi.fn(), submeterVistoria: vi.fn() }));

function resposta(status: VistoriaStatus, version: number): VistoriaResponse {
  return {
    id: 10, version, clienteId: 1, status, endereco: "Rua Teste", tipoImovel: "APARTAMENTO",
    ambientes: [{ id: 5, nome: "Sala", tipo: "SALA", ordem: 0 }],
    dataCriacao: "2026-10-08T10:00:00", dataConclusao: null, manifestacoes: [],
    imagens: [{ id: 8, ambienteId: 5, ambienteNome: "Sala", categoria: "VISAO_GERAL",
      protocoloItem: null, dataUpload: "2026-10-08T10:01:00", conteudoUrl: "/api/imagens/8/conteudo",
      statusAnalise: status === "REVISAO_PENDENTE" ? "CONCLUIDA" : "FALHOU" }],
    analiseIa: status === "REVISAO_PENDENTE" ? {
      version: 2, execucao: { provider: "mock", modelo: "fixture", versaoPrompt: "2",
        identificadorAnalise: "analise-10", concluidaEm: "2026-10-08T10:02:00" },
      imagens: [], ambientes: [{ id: 5, nome: "Sala", resultado: "APROVADO", motivoResultado: null }],
      resultadoGeral: "APROVADO", motivoResultadoGeral: null,
    } : null,
  };
}

describe("GerandoScreen retry", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    router.replace.mockReset();
    vi.mocked(buscarVistoria).mockReset();
    vi.mocked(submeterVistoria).mockReset();
    vi.mocked(submeterVistoria).mockResolvedValue(resposta("AGUARDANDO_IA", 2));
  });
  afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

  it("exibe a nova falha após reenviar a análise", async () => {
    vi.mocked(buscarVistoria).mockResolvedValueOnce(resposta("FALHA_IA", 1))
      .mockResolvedValue(resposta("FALHA_IA", 3));
    await act(async () => { render(<GerandoScreen vistoriaId={10} />); });
    expect(screen.getByRole("main").classList.contains("screen--dark")).toBe(false);
    expect(screen.getByRole("heading", { name: "Não deu certo desta vez" })).toBeDefined();
    expect(screen.getByText("0%")).toBeDefined();
    expect(screen.getByText("falhou")).toBeDefined();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" })); });
    expect(screen.getByRole("heading", { name: "Não deu certo desta vez" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Tentar novamente" })).toBeDefined();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("avança ao checklist quando a nova análise termina", async () => {
    vi.mocked(buscarVistoria).mockResolvedValueOnce(resposta("FALHA_IA", 1))
      .mockResolvedValue(resposta("REVISAO_PENDENTE", 3));
    await act(async () => { render(<GerandoScreen vistoriaId={10} />); });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" })); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1600); });
    expect(router.replace).toHaveBeenCalledWith("/imovel/10/checklist");
    expect(screen.queryByRole("button", { name: "Tentar novamente" })).toBeNull();
  });

  it("avisa a espera longa e consulta com intervalo crescente", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(resposta("AGUARDANDO_IA", 2));
    render(<GerandoScreen vistoriaId={10} />);

    await act(async () => { await vi.advanceTimersByTimeAsync(30_000); });
    expect(screen.queryByText(/Está demorando mais que o normal/)).toBeNull();

    // Com consultas a cada até 15 s, o aviso surge na primeira consulta depois de 60 s.
    await act(async () => { await vi.advanceTimersByTimeAsync(40_000); });
    expect(screen.getByText(
      "Está demorando mais que o normal. Você pode sair: a análise continua e o resultado fica na sua vistoria.",
    )).toBeDefined();
    // Sem intervalo crescente seriam 28 consultas em 70 s.
    expect(vi.mocked(buscarVistoria).mock.calls.length).toBeLessThan(15);
  });
});

describe("GerandoScreen — jornada por estado (T14)", () => {
  beforeEach(() => {
    router.replace.mockReset();
    vi.mocked(buscarVistoria).mockReset();
    vi.mocked(submeterVistoria).mockReset();
  });

  it("rascunho aberto em gerando volta aos ambientes sem submeter", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue({ ...resposta("AGUARDANDO_IA", 1), status: "EM_RASCUNHO" });
    render(<GerandoScreen vistoriaId={10} />);
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith("/imovel/10/ambientes"));
    expect(submeterVistoria).not.toHaveBeenCalled();
  });

  it("falha de leitura 404 não oferece tentar de novo e permite voltar", async () => {
    vi.mocked(buscarVistoria).mockRejectedValue(new ApiError({ type: "about:blank", title: "x", status: 404, detail: "não existe" }));
    render(<GerandoScreen vistoriaId={10} />);
    expect(await screen.findByText("Vistoria não encontrada")).toBeDefined();
    expect(screen.queryByRole("button", { name: /Tentar/ })).toBeNull();
    expect(screen.getByRole("link", { name: "Voltar ao início" }).getAttribute("href")).toBe("/");
  });
});

describe("GerandoScreen — retomada depois de um esclarecimento", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    router.replace.mockReset();
    vi.mocked(buscarVistoria).mockReset();
    vi.mocked(buscarVistoria).mockResolvedValue(resposta("REVISAO_PENDENTE", 5));
  });
  afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

  it("volta à conferência no ponto de origem quando a análise termina", async () => {
    await act(async () => {
      render(<GerandoScreen vistoriaId={10} retomada={{ origem: { imagemId: 8, indiceAchado: 1 }, retorno: "VERIFICACAO" }} />);
    });
    await act(async () => { await vi.advanceTimersByTimeAsync(1600); });
    expect(router.replace).toHaveBeenCalledWith("/imovel/10/verificacao?origem=8-1");
  });

  it("o retorno do checklist não carrega a origem e nunca vai direto ao relatório", async () => {
    await act(async () => {
      render(<GerandoScreen vistoriaId={10} retomada={{ origem: { imagemId: 8, indiceAchado: 1 }, retorno: "CHECKLIST" }} />);
    });
    await act(async () => { await vi.advanceTimersByTimeAsync(1600); });
    expect(router.replace).toHaveBeenCalledWith("/imovel/10/checklist");
    expect(router.replace).not.toHaveBeenCalledWith(expect.stringContaining("relatorio"));
  });

  it("sem retomada o destino continua sendo o checklist", async () => {
    await act(async () => { render(<GerandoScreen vistoriaId={10} />); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1600); });
    expect(router.replace).toHaveBeenCalledWith("/imovel/10/checklist");
  });
});
