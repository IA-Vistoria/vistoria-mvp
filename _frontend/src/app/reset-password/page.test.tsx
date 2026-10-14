import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api";
import { resetPassword } from "@/features/auth/auth-service";
import ResetPasswordPage from "./page";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));
const { searchParams } = vi.hoisted(() => ({ searchParams: new URLSearchParams() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => searchParams,
}));

vi.mock("@/features/auth/auth-service", () => ({
  resetPassword: vi.fn(),
}));

describe("ResetPasswordPage", () => {
  beforeEach(() => {
    replace.mockReset();
    searchParams.set("token", "token-valid");
    window.location.hash = "#token=token-valid";
    vi.mocked(resetPassword).mockReset();
  });

  it("envia a nova senha, desabilita o formulário durante o reset e volta ao login", async () => {
    let resolveReset!: () => void;
    vi.mocked(resetPassword).mockImplementation(
      () => new Promise<void>((resolve) => { resolveReset = resolve; }),
    );
    const user = userEvent.setup();
    render(<ResetPasswordPage />);

    expect(screen.getByRole("main").className).toContain("password-recovery-screen");
    await user.type(screen.getByLabelText("Nova senha"), "Senha-nova-123");
    await user.click(screen.getByRole("button", { name: "Salvar senha" }));
    expect((screen.getByRole("button", { name: "Salvando..." }) as HTMLButtonElement).disabled).toBe(true);
    expect(resetPassword).toHaveBeenCalledWith("token-valid", "Senha-nova-123");
    resolveReset();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/login"));
  });

  it.each(["inválido", "expirado", "reusado"])(
    "mostra mensagem neutra para token %s",
    async () => {
      vi.mocked(resetPassword).mockRejectedValue(new ApiError({
        type: "urn:vistoria:problem:invalid-token",
        title: "Token inválido",
        status: 400,
        detail: "Token inválido",
      }));
      const user = userEvent.setup();
      render(<ResetPasswordPage />);

      await user.type(screen.getByLabelText("Nova senha"), "Senha-nova-123");
      await user.click(screen.getByRole("button", { name: "Salvar senha" }));

      expect((await screen.findByRole("alert")).textContent).toContain(
        "Link inválido ou expirado. Solicite uma nova recuperação.",
      );
      expect(replace).not.toHaveBeenCalled();
      expect((screen.getByRole("button", { name: "Salvar senha" }) as HTMLButtonElement).disabled).toBe(false);
    },
  );

  it("sem token mostra link inválido e oferece novo link sem pedir senha", () => {
    searchParams.delete("token");
    window.location.hash = "";
    render(<ResetPasswordPage />);
    expect(screen.getByRole("heading", { name: "Link inválido ou incompleto" })).toBeDefined();
    expect(screen.queryByLabelText("Nova senha")).toBeNull();
    expect(screen.getByRole("link", { name: "Solicitar novo link" }).getAttribute("href")).toBe("/recuperar-senha");
  });
});
