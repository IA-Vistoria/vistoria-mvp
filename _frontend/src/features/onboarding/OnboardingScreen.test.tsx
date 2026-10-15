import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { OnboardingScreen } from "./OnboardingScreen";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
}));

describe("OnboardingScreen", () => {
  beforeEach(() => replace.mockReset());

  it("apresenta a primeira tela do protótipo v1 em superfície clara", () => {
    render(<OnboardingScreen />);

    expect(screen.getByRole("main").classList.contains("screen--dark")).toBe(false);
    expect(screen.getByRole("heading", { name: "Você fotografa, eu analiso." })).toBeDefined();
    expect(screen.getByText(/A análise identifica indícios visíveis nas fotos/)).toBeDefined();
    expect(screen.getByRole("button", { name: "Pular" })).toBeDefined();
  });

  it("avança pelas três telas e termina na home", async () => {
    const user = userEvent.setup();
    render(<OnboardingScreen />);

    await user.click(screen.getByRole("button", { name: "Continuar" }));
    expect(screen.getByRole("heading", { name: "Um roteiro, ambiente por ambiente." })).toBeDefined();

    await user.click(screen.getByRole("button", { name: "Continuar" }));
    expect(screen.getByRole("heading", { name: "Sua foto vira documento." })).toBeDefined();
    expect(screen.getByText("Pronto para compartilhar")).toBeDefined();
    expect(screen.queryByText("Enviado à construtora")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Começar" }));
    expect(replace).toHaveBeenCalledWith("/");
  });

  it("ao rever pela Ajuda, pular volta para a Ajuda", async () => {
    render(<OnboardingScreen destinoFinal="/ajuda" />);
    fireEvent.click(screen.getByRole("button", { name: "Pular" }));
    expect(replace).toHaveBeenCalledWith("/ajuda");
  });
});

describe("OnboardingScreen — promessas e limites (U04)", () => {
  it("fala em indícios visíveis nas fotos e não aconselha assinar nem promete diagnóstico", async () => {
    const { ONBOARDING_SLIDES } = await import("./slides");
    const textos = ONBOARDING_SLIDES.map((slide) => `${slide.title} ${slide.body}`).join(" ");

    expect(textos).toMatch(/indícios visíveis nas fotos/i);
    expect(textos).toMatch(/registre outro ângulo/i);
    expect(textos).not.toMatch(/\bassin(e|ar)\b|antes de assinar|diagnóstic|laudo|garant/i);
  });

  it("expõe o progresso com papel válido e deixa a região rolável alcançável pelo teclado", () => {
    render(<OnboardingScreen />);

    expect(screen.getByRole("img", { name: "Passo 1 de 3" })).toBeDefined();
    const regiao = screen.getByRole("region", { name: "Conteúdo da etapa" });
    expect(regiao.getAttribute("tabindex")).toBe("0");
  });
});
