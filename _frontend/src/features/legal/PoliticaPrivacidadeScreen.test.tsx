import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getPublicConfig } from "@/features/auth/auth-service";
import { PoliticaPrivacidadeScreen } from "./PoliticaPrivacidadeScreen";

const { back, push } = vi.hoisted(() => ({ back: vi.fn(), push: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ back, push }),
}));

vi.mock("@/features/auth/auth-service", () => ({
  getPublicConfig: vi.fn(),
}));

describe("PoliticaPrivacidadeScreen", () => {
  beforeEach(() => {
    back.mockReset();
    push.mockReset();
    vi.mocked(getPublicConfig).mockReset();
    vi.mocked(getPublicConfig).mockResolvedValue({
      demoMode: false,
      emailSuporte: "privacidade@vistoria.app",
    });
  });

  it("renderiza cabeçalho, aviso de rascunho e termos fundamentais de privacidade", async () => {
    render(<PoliticaPrivacidadeScreen />);

    expect(screen.getByRole("heading", { name: /política de privacidade/i })).toBeDefined();
    expect(screen.getByText(/rascunho preliminar/i)).toBeDefined();

    // Seções principais
    expect(screen.getByRole("heading", { name: /1\. dados coletados/i })).toBeDefined();
    expect(screen.getByRole("heading", { name: /2\. finalidade do tratamento/i })).toBeDefined();
    expect(screen.getByRole("heading", { name: /3\. inteligência artificial de terceiros/i })).toBeDefined();
    expect(screen.getByRole("heading", { name: /4\. armazenamento e retenção/i })).toBeDefined();
    expect(screen.getByRole("heading", { name: /5\. exclusão de conta e de dados/i })).toBeDefined();

    // IA de terceiro
    expect(screen.getByText(/Oracle Cloud Infrastructure/i)).toBeDefined();
    expect(screen.getByText(/Google Gemini/i)).toBeDefined();

    // Retenção
    expect(screen.getByText(/enquanto a conta existir/i)).toBeDefined();

    // Contato de suporte
    const linkSuporte = await screen.findByRole("link", { name: /privacidade@vistoria\.app/i });
    expect(linkSuporte.getAttribute("href")).toBe("mailto:privacidade@vistoria.app");
  });

  it("permite voltar pela navegação", async () => {
    const user = userEvent.setup();
    render(<PoliticaPrivacidadeScreen />);

    const voltarBtn = screen.getByRole("button", { name: /voltar/i });
    await user.click(voltarBtn);

    expect(back).toHaveBeenCalledOnce();
  });

  it("não quebra e omite contato de suporte quando emailSuporte estiver vazio", async () => {
    vi.mocked(getPublicConfig).mockResolvedValue({
      demoMode: false,
      emailSuporte: "",
    });

    render(<PoliticaPrivacidadeScreen />);

    expect(screen.getByRole("heading", { name: /política de privacidade/i })).toBeDefined();
    expect(screen.queryByRole("link", { name: /mailto:/i })).toBeNull();
  });
});
