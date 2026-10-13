import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ConfirmarAcaoSheet } from "./ConfirmarAcaoSheet";

describe("ConfirmarAcaoSheet", () => {
  it("foca Voltar, cancela com Escape e devolve foco ao acionador", () => {
    const acionador = document.createElement("button");
    document.body.append(acionador);
    acionador.focus();
    const confirmar = vi.fn();
    const fechar = vi.fn();
    const { unmount } = render(<ConfirmarAcaoSheet title="Remover foto?" description="A foto será removida."
      confirmLabel="Remover foto" returnFocusTo={acionador} onConfirm={confirmar} onClose={fechar} />);
    expect(screen.getByRole("button", { name: "Voltar" })).toBe(document.activeElement);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(fechar).toHaveBeenCalledOnce();
    expect(confirmar).not.toHaveBeenCalled();
    unmount();
    expect(document.activeElement).toBe(acionador);
    acionador.remove();
  });

  it("confirma somente pelo botão destrutivo", () => {
    const confirmar = vi.fn();
    const fechar = vi.fn();
    render(<ConfirmarAcaoSheet title="Remover foto?" description="A foto será removida."
      confirmLabel="Remover foto" returnFocusTo={null} onConfirm={confirmar} onClose={fechar} />);
    fireEvent.click(screen.getByRole("button", { name: "Remover foto" }));
    expect(confirmar).toHaveBeenCalledOnce();
    expect(fechar).not.toHaveBeenCalled();
  });

  it("mantém o foco na folha após renderização nova e Tab vindo de fora", () => {
    const acionador = document.createElement("button");
    document.body.append(acionador);
    const { rerender, unmount } = render(<ConfirmarAcaoSheet title="Remover foto?" description="A foto será removida."
      confirmLabel="Remover foto" returnFocusTo={acionador} onConfirm={vi.fn()} onClose={() => undefined} />);
    const voltar = screen.getByRole("button", { name: "Voltar" });
    const confirmar = screen.getByRole("button", { name: "Remover foto" });
    confirmar.focus();
    rerender(<ConfirmarAcaoSheet title="Remover foto?" description="A foto será removida."
      confirmLabel="Remover foto" returnFocusTo={acionador} onConfirm={vi.fn()} onClose={() => undefined} />);
    expect(document.activeElement).toBe(confirmar);
    acionador.focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(voltar);
    unmount();
    acionador.remove();
  });
});
