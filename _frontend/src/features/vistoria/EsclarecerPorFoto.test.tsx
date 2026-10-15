import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EsclarecerPorFoto } from "./EsclarecerPorFoto";
import type { PontoComplementavel } from "./complemento-captura";
import { buscarEvidenciaUrl, enviarComplemento, reabrirParaNovasFotos } from "./vistoria-service";
import type { ComplementoFotografico } from "./types";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("./vistoria-service", () => ({
  enviarComplemento: vi.fn(),
  buscarComplementoPorSolicitacao: vi.fn(async () => null),
  buscarEvidenciaUrl: vi.fn(),
  reabrirParaNovasFotos: vi.fn(),
}));

const ponto: PontoComplementavel = {
  origem: { imagemId: 7, indiceAchado: 1, analiseHash: "a".repeat(64) },
  titulo: "Fissura aparente",
  localizacao: "Parede da janela",
  area: null,
};

const criado: ComplementoFotografico = {
  id: "22222222-2222-4222-8222-222222222222", solicitacaoId: "33333333-3333-4333-8333-333333333333", imagemDetalheId: 40,
  ambienteId: 5, origem: ponto.origem, statusAnalise: "PENDENTE", indicesAchadosRelacionados: [], limitacoes: [],
  dataCriacao: "2026-10-14T10:00:00Z", vistoriaVersion: 4, vistoriaStatus: "EM_RASCUNHO",
};

function montar(retorno: "VERIFICACAO" | "CHECKLIST" = "VERIFICACAO") {
  return render(<EsclarecerPorFoto vistoriaId={10} versao={3} ambienteId={5} ponto={ponto} retorno={retorno} />);
}

describe("EsclarecerPorFoto", () => {
  beforeEach(() => {
    push.mockReset();
    vi.mocked(enviarComplemento).mockReset();
    vi.mocked(reabrirParaNovasFotos).mockReset();
    vi.mocked(buscarEvidenciaUrl).mockReset().mockResolvedValue("blob:original");
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("abrir e fechar o sheet não chama a API nem reabre a vistoria", async () => {
    montar();
    const abrir = screen.getByRole("button", { name: "Fotografar o detalhe deste ponto" });

    fireEvent.click(abrir);
    const sheet = await screen.findByRole("dialog", { name: "Detalhe do ponto" });
    fireEvent.click(within(sheet).getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(enviarComplemento).not.toHaveBeenCalled();
    expect(reabrirParaNovasFotos).not.toHaveBeenCalled();
    await waitFor(() => expect(document.activeElement).toBe(abrir));
  });

  it("envio bem-sucedido não reabre manualmente e leva à captura com a retomada do complemento", async () => {
    vi.mocked(enviarComplemento).mockResolvedValue(criado);
    montar("VERIFICACAO");
    fireEvent.click(screen.getByRole("button", { name: "Fotografar o detalhe deste ponto" }));
    await screen.findByRole("dialog", { name: "Detalhe do ponto" });

    fireEvent.change(screen.getByTestId("esclarecer-gallery-input"), {
      target: { files: [new File(["d"], "detalhe.jpg", { type: "image/jpeg" })] },
    });

    await waitFor(() => expect(push).toHaveBeenCalledWith(`/imovel/10/captura/5?complemento=${criado.id}&retorno=VERIFICACAO`));
    expect(enviarComplemento).toHaveBeenCalledWith(10, expect.objectContaining({ ambienteId: 5, version: 3, origem: ponto.origem }), expect.any(Blob));
    expect(reabrirParaNovasFotos).not.toHaveBeenCalled();
  });

  it("o retorno do checklist também vai na URL e duas fotos são rejeitadas sem API", async () => {
    vi.mocked(enviarComplemento).mockResolvedValue(criado);
    montar("CHECKLIST");
    fireEvent.click(screen.getByRole("button", { name: "Fotografar o detalhe deste ponto" }));
    await screen.findByRole("dialog", { name: "Detalhe do ponto" });

    fireEvent.change(screen.getByTestId("esclarecer-gallery-input"), {
      target: { files: [new File(["a"], "a.jpg", { type: "image/jpeg" }), new File(["b"], "b.jpg", { type: "image/jpeg" })] },
    });
    expect(await screen.findByText("Uma foto por ponto")).toBeDefined();
    expect(enviarComplemento).not.toHaveBeenCalled();

    fireEvent.change(screen.getByTestId("esclarecer-gallery-input"), {
      target: { files: [new File(["d"], "detalhe.jpg", { type: "image/jpeg" })] },
    });
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/imovel/10/captura/5?complemento=${criado.id}&retorno=CHECKLIST`));
  });

  it("a câmera só é pedida depois da orientação, e recusar a orientação não bloqueia a galeria", async () => {
    montar();
    const cliques: string[] = [];
    const original = HTMLInputElement.prototype.click;
    HTMLInputElement.prototype.click = function (this: HTMLInputElement) { cliques.push(this.dataset.testid ?? ""); };
    try {
      fireEvent.click(screen.getByRole("button", { name: "Fotografar o detalhe deste ponto" }));
      await screen.findByRole("dialog", { name: "Detalhe do ponto" });

      fireEvent.click(screen.getByRole("button", { name: "Tirar foto do detalhe" }));
      const aviso = screen.getByRole("dialog", { name: "Antes de abrir a câmera" });
      expect(cliques).toEqual([]);
      fireEvent.click(within(aviso).getByRole("button", { name: "Agora não" }));
      expect(cliques).toEqual([]);

      fireEvent.click(screen.getByRole("button", { name: "Escolher da galeria" }));
      expect(cliques).toEqual(["esclarecer-gallery-input"]);

      fireEvent.click(screen.getByRole("button", { name: "Tirar foto do detalhe" }));
      fireEvent.click(within(screen.getByRole("dialog", { name: "Antes de abrir a câmera" })).getByRole("button", { name: "Continuar para a câmera" }));
      expect(cliques).toEqual(["esclarecer-gallery-input", "esclarecer-camera-input"]);
    } finally {
      HTMLInputElement.prototype.click = original;
    }
  });

  it("Escape fecha apenas o aviso de câmera e mantém o detalhe e o foco", async () => {
    montar();
    fireEvent.click(screen.getByRole("button", { name: "Fotografar o detalhe deste ponto" }));
    const detalhe = await screen.findByRole("dialog", { name: "Detalhe do ponto" });
    const fotografar = within(detalhe).getByRole("button", { name: "Tirar foto do detalhe" });
    fireEvent.click(fotografar);
    await screen.findByRole("dialog", { name: "Antes de abrir a câmera" });

    fireEvent.keyDown(document, { key: "Escape" });

    expect(screen.queryByRole("dialog", { name: "Antes de abrir a câmera" })).toBeNull();
    expect(screen.getByRole("dialog", { name: "Detalhe do ponto" })).toBe(detalhe);
    await waitFor(() => expect(document.activeElement).toBe(fotografar));
    expect(enviarComplemento).not.toHaveBeenCalled();
    expect(reabrirParaNovasFotos).not.toHaveBeenCalled();
  });

  it("Tab no aviso de câmera não devolve o foco ao modal de detalhe", async () => {
    montar();
    fireEvent.click(screen.getByRole("button", { name: "Fotografar o detalhe deste ponto" }));
    await screen.findByRole("dialog", { name: "Detalhe do ponto" });
    fireEvent.click(screen.getByRole("button", { name: "Tirar foto do detalhe" }));
    const aviso = screen.getByRole("dialog", { name: "Antes de abrir a câmera" });
    const primeiro = within(aviso).getByRole("button", { name: "Continuar para a câmera" });
    const ultimo = within(aviso).getByRole("button", { name: "Agora não" });

    primeiro.focus();
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(ultimo);
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(primeiro);
  });

  it("desabilitado não abre o sheet", () => {
    render(<EsclarecerPorFoto vistoriaId={10} versao={3} ambienteId={5} ponto={ponto} retorno="CHECKLIST" desabilitado />);
    expect((screen.getByRole("button", { name: "Fotografar o detalhe deste ponto" }) as HTMLButtonElement).disabled).toBe(true);
  });
});
