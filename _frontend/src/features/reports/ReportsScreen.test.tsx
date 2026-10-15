import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { listarMinhasVistorias } from "@/features/vistoria/vistoria-service";
import { ReportsScreen } from "./ReportsScreen";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

vi.mock("@/features/vistoria/vistoria-service", () => ({
  listarMinhasVistorias: vi.fn(),
}));

const baseVistoria = {
  id: 21,
  version: 2,
  clienteId: 7,
  status: "RELATORIO_DISPONIVEL" as const,
  endereco: "Rua das Flores, 21",
  tipoImovel: "APARTAMENTO" as const,
  ambientes: [],
  dataCriacao: "2026-01-01T00:00:00",
  dataConclusao: "2026-01-02T00:00:00",
  imagens: [],
  analiseIa: null,
  manifestacoes: [],
};

describe("ReportsScreen", () => {
  beforeEach(() => {
    push.mockReset();
    vi.mocked(listarMinhasVistorias).mockReset();
  });

  it("mostra o estado vazio dentro do shell de relatórios", async () => {
    vi.mocked(listarMinhasVistorias).mockResolvedValue({ content: [], pagina: 0, tamanho: 20, totalElementos: 0, totalPaginas: 0 });
    render(<ReportsScreen />);

    expect(await screen.findByText("Nenhum relatório ainda")).toBeTruthy();
    expect(screen.getByRole("main").className).toContain("reports-screen");
  });

  it("abre um relatório formalizado pelo endereço do cartão", async () => {
    vi.mocked(listarMinhasVistorias).mockResolvedValue({ content: [baseVistoria], pagina: 0, tamanho: 20, totalElementos: 1, totalPaginas: 1 });
    render(<ReportsScreen />);

    const card = await screen.findByRole("button", { name: /Rua das Flores, 21/ });
    expect(card.className).toContain("report-list__item");
    card.click();
    expect(push).toHaveBeenCalledWith("/imovel/21/relatorio");
  });

  it("mostra a data local de formalização no histórico", async () => {
    vi.mocked(listarMinhasVistorias).mockResolvedValue({
      content: [{ ...baseVistoria, dataConclusao: "2026-10-09T00:03:48" }],
      pagina: 0, tamanho: 20, totalElementos: 1, totalPaginas: 1,
    });
    render(<ReportsScreen />);
    expect(await screen.findByText("Formalizado em 08/10/2026")).toBeDefined();
  });

  function pagina(ids: number[], numero: number, totalPaginas: number) {
    return {
      content: ids.map((id) => ({ ...baseVistoria, id, endereco: `Rua ${id}` })),
      pagina: numero, tamanho: 20, totalElementos: totalPaginas * 20, totalPaginas,
    };
  }

  function enderecos() {
    return screen.getAllByRole("button", { name: /^Rua \d+/ }).map((card) => card.querySelector("strong")!.textContent);
  }

  it("pede à API só relatórios formalizados, 20 por página", async () => {
    vi.mocked(listarMinhasVistorias).mockResolvedValue(pagina([21], 0, 1));
    render(<ReportsScreen />);

    await screen.findByText("Rua 21");
    expect(listarMinhasVistorias).toHaveBeenCalledWith({ status: "RELATORIO_DISPONIVEL", page: 0, size: 20 });
    expect(screen.queryByRole("button", { name: "Carregar mais" })).toBeNull();
  });

  it("acrescenta a página seguinte ao fim sem repetir relatórios", async () => {
    vi.mocked(listarMinhasVistorias)
      .mockResolvedValueOnce(pagina([21, 22], 0, 2))
      .mockResolvedValueOnce(pagina([22, 23], 1, 2));
    const user = userEvent.setup();
    render(<ReportsScreen />);
    await screen.findByText("Rua 22");

    await user.click(screen.getByRole("button", { name: "Carregar mais" }));

    await screen.findByText("Rua 23");
    expect(listarMinhasVistorias).toHaveBeenLastCalledWith({ status: "RELATORIO_DISPONIVEL", page: 1, size: 20 });
    expect(enderecos()).toEqual(["Rua 21", "Rua 22", "Rua 23"]);
    await waitFor(() => expect(screen.queryByRole("button", { name: "Carregar mais" })).toBeNull());
  });

  it("mantém a lista e permite tentar de novo quando a página seguinte falha", async () => {
    vi.mocked(listarMinhasVistorias)
      .mockResolvedValueOnce(pagina([21], 0, 2))
      .mockRejectedValueOnce(new Error("rede"));
    const user = userEvent.setup();
    render(<ReportsScreen />);
    await screen.findByText("Rua 21");

    await user.click(screen.getByRole("button", { name: "Carregar mais" }));

    expect(await screen.findByText("Não foi possível carregar mais relatórios.")).toBeDefined();
    expect(enderecos()).toEqual(["Rua 21"]);
    expect(screen.getByRole("button", { name: "Carregar mais" })).toBeDefined();
  });
});

describe("ReportsScreen — resumo de gravidade por relatório (F2)", () => {
  it("cada cartão mostra as etiquetas de gravidade do relatório", async () => {
    const ap = (id: string, gravidade: "ALTA" | "MEDIA" | "BAIXA") => ({
      id, ambienteId: 1, ambienteNome: "Sala", elemento: "PAREDES", defeito: "UMIDADE", titulo: "Parede · umidade",
      gravidade, confianca: "ALTA" as const, representante: { imagemId: 1, indiceAchado: 0 },
      membros: [{ imagemId: 1, indiceAchado: 0 }], fotos: [1], respondido: true, decisao: "CONCORDO",
    });
    vi.mocked(listarMinhasVistorias).mockResolvedValue({
      content: [{ ...baseVistoria, apontamentos: [ap("a", "ALTA"), ap("b", "BAIXA"), ap("c", "BAIXA")] }],
      pagina: 0, tamanho: 20, totalElementos: 1, totalPaginas: 1,
    });
    render(<ReportsScreen />);
    const cartao = await screen.findByRole("button", { name: /Rua das Flores, 21/ });
    expect(cartao.querySelector(".etiqueta-gravidade--atencao")?.textContent).toBe("1 atenção");
    expect(cartao.querySelector(".etiqueta-gravidade--leve")?.textContent).toBe("2 leve");
  });
});

