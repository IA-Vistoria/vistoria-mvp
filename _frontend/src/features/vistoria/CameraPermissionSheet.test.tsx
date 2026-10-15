import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { CameraPermissionSheet } from "./CameraPermissionSheet";

describe("CameraPermissionSheet", () => {
  it("expõe diálogo nomeado e ações, com foco inicial em continuar", () => {
    const onAllow = vi.fn();
    const onDismiss = vi.fn();
    render(<CameraPermissionSheet onAllow={onAllow} onDismiss={onDismiss} />);

    expect(screen.getByRole("dialog", { name: "Antes de abrir a câmera" }).className).toContain("camera-permission");
    const continuar = screen.getByRole("button", { name: "Continuar para a câmera" });
    expect(continuar.className).toContain("button--primary");
    expect(document.activeElement).toBe(continuar);
    expect(screen.getByRole("button", { name: "Agora não" }).className).toContain("button--ghost");

    fireEvent.click(continuar);
    fireEvent.click(screen.getByRole("button", { name: "Agora não" }));
    expect(onAllow).toHaveBeenCalledOnce();
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it("informa a análise por IA sem afirmar que concede ou já tem permissão", () => {
    render(<CameraPermissionSheet onAllow={vi.fn()} onDismiss={vi.fn()} />);

    const aviso = screen.getByRole("dialog").querySelector("p")!.textContent!.replace(/\s+/g, " ").trim();
    expect(aviso).toContain("analisadas por um serviço de inteligência artificial");
    expect(aviso).toContain("O navegador ou o sistema pode pedir sua permissão");
    expect(aviso).not.toMatch(/permitir|permissão concedida|ficam só/i);
  });

  it("Escape fecha como recusa", () => {
    const onDismiss = vi.fn();
    render(<CameraPermissionSheet onAllow={vi.fn()} onDismiss={onDismiss} />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onDismiss).toHaveBeenCalledOnce();
  });
});
