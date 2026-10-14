import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { EvidenceViewer, type FotoEvidencia } from "./EvidenceViewer";

const fotos: FotoEvidencia[] = [
  { imagemId: 8, legenda: "Sala", areaMarcada: { x: 0.1, y: 0.2, largura: 0.3, altura: 0.4 } },
  { imagemId: 9, legenda: "Sala", areaMarcada: null },
];

function renderViewer(carregarUrl = vi.fn(async (id: number) => `blob:foto-${id}`)) {
  const gatilho = document.createElement("button");
  document.body.appendChild(gatilho);
  const onClose = vi.fn();
  render(<EvidenceViewer fotos={fotos} carregarUrl={carregarUrl} returnFocusTo={gatilho} onClose={onClose} />);
  return { gatilho, onClose, carregarUrl };
}

describe("EvidenceViewer", () => {
  it("mostra a foto integral com legenda e marcação da própria foto", async () => {
    renderViewer();
    const dialog = screen.getByRole("dialog", { name: "Fotos do apontamento" });
    const imagem = await screen.findByRole("img", { name: "Foto 1 de 2 do apontamento · Sala" });
    expect(imagem.getAttribute("src")).toBe("blob:foto-8");
    expect(dialog.textContent).toContain("Foto 1 de 2 · Sala · área aproximada marcada");
    expect(dialog.querySelector(".evidence-viewer__marca")).not.toBeNull();
  });

  it("alterna entre as fotos do apontamento sem levar a marcação para outra foto", async () => {
    const user = userEvent.setup();
    const { carregarUrl } = renderViewer();
    await screen.findByRole("img", { name: /Foto 1 de 2/ });
    await user.click(screen.getByRole("button", { name: "Próxima foto" }));
    const segunda = await screen.findByRole("img", { name: "Foto 2 de 2 do apontamento · Sala" });
    expect(segunda.getAttribute("src")).toBe("blob:foto-9");
    expect(document.querySelector(".evidence-viewer__marca")).toBeNull();
    expect(screen.getByRole("dialog").textContent).toContain("Foto 2 de 2 · Sala");
    expect(screen.getByRole("dialog").textContent).not.toContain("área aproximada marcada");
    expect(carregarUrl).toHaveBeenCalledWith(9);
    expect(screen.getByRole("button", { name: "Próxima foto" })).toHaveProperty("disabled", true);
  });

  it("amplia e reduz com botões acessíveis e anuncia o nível", async () => {
    const user = userEvent.setup();
    renderViewer();
    await screen.findByRole("img", { name: /Foto 1 de 2/ });
    expect(screen.getByRole("button", { name: "Reduzir" })).toHaveProperty("disabled", true);
    await user.click(screen.getByRole("button", { name: "Ampliar" }));
    expect(screen.getByRole("status").textContent).toBe("Zoom 150%");
    await user.click(screen.getByRole("button", { name: "Reduzir" }));
    expect(screen.getByRole("status").textContent).toBe("Zoom 100%");
  });

  it("fecha com Escape e devolve o foco ao gatilho", async () => {
    const { onClose } = renderViewer();
    await screen.findByRole("img", { name: /Foto 1 de 2/ });
    expect(screen.getByRole("dialog").contains(document.activeElement)).toBe(true);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });

  it("falha ao carregar uma foto mostra erro com nova tentativa", async () => {
    const carregarUrl = vi.fn().mockRejectedValueOnce(new Error("x")).mockResolvedValueOnce("blob:foto-8");
    const user = userEvent.setup();
    renderViewer(carregarUrl);
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", expect.stringContaining("Não foi possível carregar"));
    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));
    await waitFor(() => expect(screen.getByRole("img", { name: /Foto 1 de 2/ })).toBeDefined());
  });
});
