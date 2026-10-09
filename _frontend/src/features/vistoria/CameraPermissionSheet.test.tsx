import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { CameraPermissionSheet } from "./CameraPermissionSheet";

describe("CameraPermissionSheet", () => {
  it("expõe diálogo nomeado e ações com estrutura V1", () => {
    const onAllow = vi.fn();
    const onDismiss = vi.fn();
    render(<CameraPermissionSheet onAllow={onAllow} onDismiss={onDismiss} />);

    expect(screen.getByRole("dialog", { name: "Posso usar a câmera?" }).className).toContain("camera-permission");
    expect(screen.getByRole("button", { name: "Permitir câmera" }).className).toContain("button--primary");
    expect(screen.getByRole("button", { name: "Agora não" }).className).toContain("button--ghost");

    fireEvent.click(screen.getByRole("button", { name: "Permitir câmera" }));
    fireEvent.click(screen.getByRole("button", { name: "Agora não" }));
    expect(onAllow).toHaveBeenCalledOnce();
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it("informa que as fotos são analisadas por um serviço de inteligência artificial", () => {
    render(<CameraPermissionSheet onAllow={vi.fn()} onDismiss={vi.fn()} />);

    const aviso = screen.getByRole("dialog").querySelector("p")!.textContent!.replace(/\s+/g, " ").trim();
    expect(aviso).toBe("Eu procuro sinais de fissura, umidade e outros problemas nas suas fotos. "
      + "Elas são analisadas por um serviço de inteligência artificial e ficam guardadas na sua vistoria.");
    expect(aviso).not.toContain("ficam só");
  });
});
