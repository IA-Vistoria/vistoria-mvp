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
    expect(screen.getByText("Eu aponto rachadura, mofo, infiltração e falta de acabamento nas suas fotos.")).toBeDefined();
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
