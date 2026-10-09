import { render, screen } from "@testing-library/react";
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
});
