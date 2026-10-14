import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ComplementoCaptureSheet } from "./ComplementoCaptureSheet";
import type { PontoComplementavel } from "./complemento-captura";

const ponto: PontoComplementavel = {
  origem: { imagemId: 7, indiceAchado: 1, analiseHash: "a".repeat(64) },
  titulo: "Fissura aparente",
  localizacao: "Parede da janela",
  area: { x: 0.2, y: 0.3, largura: 0.25, altura: 0.1 },
};

function montar(sobrescrever: Partial<Parameters<typeof ComplementoCaptureSheet>[0]> = {}) {
  const props = {
    ponto,
    miniaturaOriginal: "blob:original",
    enviando: false,
    erro: "",
    onCamera: vi.fn(),
    onGaleria: vi.fn(),
    onCancelar: vi.fn(),
    ...sobrescrever,
  };
  render(<ComplementoCaptureSheet {...props} />);
  return props;
}

describe("ComplementoCaptureSheet", () => {
  it("mostra o ponto, a foto original com a área marcada e a dica contextual", () => {
    montar();
    const dialog = screen.getByRole("dialog", { name: "Detalhe do ponto" });

    expect(dialog.textContent).toContain("Fissura aparente");
    expect(dialog.textContent).toContain("Parede da janela");
    const original = screen.getByAltText("Foto original do ponto: Fissura aparente") as HTMLImageElement;
    expect(original.src).toContain("blob:original");
    const area = dialog.querySelector<HTMLElement>(".complemento-sheet__area")!;
    expect(area.style.left).toBe("20%");
    expect(area.style.top).toBe("30%");
    expect(dialog.textContent).toMatch(/Aproxime a câmera do ponto/);
  });

  it("foca a ação principal, fecha com Escape e cancela sem enviar", () => {
    const props = montar();

    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Tirar foto do detalhe" }));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(props.onCancelar).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(props.onCancelar).toHaveBeenCalledTimes(2);
    expect(props.onCamera).not.toHaveBeenCalled();
    expect(props.onGaleria).not.toHaveBeenCalled();
  });

  it("câmera e galeria são ações separadas; a câmera entrega o acionador para devolver o foco", () => {
    const props = montar();

    const botaoCamera = screen.getByRole("button", { name: "Tirar foto do detalhe" });
    fireEvent.click(botaoCamera);
    expect(props.onCamera).toHaveBeenCalledWith(botaoCamera);
    fireEvent.click(screen.getByRole("button", { name: "Escolher da galeria" }));
    expect(props.onGaleria).toHaveBeenCalledTimes(1);
  });

  it("durante o envio desabilita tudo e ignora o fundo", () => {
    const props = montar({ enviando: true });

    for (const nome of ["Enviando…", "Escolher da galeria", "Cancelar"]) {
      expect((screen.getByRole("button", { name: nome }) as HTMLButtonElement).disabled).toBe(true);
    }
    fireEvent.click(document.querySelector(".complemento-sheet__backdrop")!);
    expect(props.onCancelar).not.toHaveBeenCalled();
  });

  it("anuncia o erro e a regra de uma foto por ponto", () => {
    montar({ erro: "Uma foto por ponto" });
    const alerta = screen.getByRole("alert");
    expect(alerta.textContent).toContain("Uma foto por ponto");
    expect(alerta.textContent).toContain("Escolha só uma imagem");
  });

  it("sem miniatura informa a indisponibilidade sem esconder as ações", () => {
    montar({ miniaturaOriginal: null });
    expect(screen.getByText("Foto original indisponível")).toBeDefined();
    expect(screen.getByRole("button", { name: "Tirar foto do detalhe" })).toBeDefined();
  });
});
