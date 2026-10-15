import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getPublicConfig } from "@/features/auth/auth-service";
import { AjudaScreen } from "./AjudaScreen";

const { back, push } = vi.hoisted(() => ({ back: vi.fn(), push: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ back, push }),
}));

vi.mock("@/features/auth/auth-service", () => ({
  getPublicConfig: vi.fn(),
}));

describe("AjudaScreen", () => {
  beforeEach(() => {
    back.mockReset();
    push.mockReset();
    vi.mocked(getPublicConfig).mockReset();
    vi.mocked(getPublicConfig).mockResolvedValue({
      demoMode: false,
      emailSuporte: "suporte@vistoria.app",
    });
  });

  it("renderiza como funciona nas 4 etapas do app, dicas de foto e limites da IA", async () => {
    render(<AjudaScreen />);

    expect(screen.getByRole("heading", { name: /ajuda/i })).toBeDefined();

    // As mesmas 4 etapas do "Etapa X de 4", numeradas uma vez só (lista ordenada).
    expect(screen.getByRole("heading", { name: /como funciona/i })).toBeDefined();
    const passos = within(screen.getByRole("list", { name: "Etapas da vistoria" })).getAllByRole("listitem");
    expect(passos.map((p) => p.querySelector("strong")?.textContent)).toEqual([
      "Fotografar os ambientes", "Análise da IA", "Verificar no local", "Relatório em PDF",
    ]);
    expect(screen.queryByText(/^1\. /)).toBeNull();

    // Dicas de foto
    expect(screen.getByRole("heading", { name: /dicas para fotografar/i })).toBeDefined();
    expect(screen.getByText(/luz acesa:/i)).toBeDefined();
    expect(screen.getByText(/foto ampla e detalhes:/i)).toBeDefined();
    expect(screen.getByText(/um passo de distância:/i)).toBeDefined();

    // Limites da IA
    expect(screen.getByRole("heading", { name: /o que a ia faz e o que não faz/i })).toBeDefined();
    expect(screen.getByText(/indícios visuais/i)).toBeDefined();
    expect(screen.getByText(/não é laudo/i)).toBeDefined();

    // Prazos para reclamar
    expect(screen.getByRole("heading", { name: /prazos para reclamar/i })).toBeDefined();
    expect(screen.getAllByText(/90 dias/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/o app não registra/)).toBeDefined();
    expect(screen.getByRole("link", { name: /Código de Defesa do Consumidor/ }).getAttribute("href"))
      .toMatch(/^https:\/\/www\.planalto\.gov\.br\//);
    expect(document.body.textContent).not.toMatch(/\b(assine|não assine)\b/i);

    // Fale conosco com email de suporte
    const linkSuporte = await screen.findByRole("link", { name: /suporte@vistoria\.app/i });
    expect(linkSuporte.getAttribute("href")).toBe("mailto:suporte@vistoria.app");
  });

  it("permite rever introdução e voltar à Ajuda no fim", async () => {
    const user = userEvent.setup();
    render(<AjudaScreen />);

    const btnOnboarding = screen.getByRole("button", { name: /rever a introdução/i });
    await user.click(btnOnboarding);

    expect(push).toHaveBeenCalledWith("/onboarding?voltar=ajuda");
  });

  it("permite voltar pela navegação", async () => {
    const user = userEvent.setup();
    render(<AjudaScreen />);

    const voltarBtn = screen.getByRole("button", { name: /voltar/i });
    await user.click(voltarBtn);

    expect(back).toHaveBeenCalledOnce();
  });

  it("oculta bloco de fale conosco quando emailSuporte não estiver configurado", async () => {
    vi.mocked(getPublicConfig).mockResolvedValue({
      demoMode: false,
      emailSuporte: "",
    });

    render(<AjudaScreen />);

    expect(screen.getByRole("heading", { name: /ajuda/i })).toBeDefined();
    expect(screen.queryByRole("link", { name: /mailto:/i })).toBeNull();
  });
});
