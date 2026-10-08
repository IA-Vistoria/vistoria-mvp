import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api";
import { requestPasswordRecovery } from "@/features/auth/auth-service";
import RecuperarSenhaPage from "./page";

vi.mock("@/features/auth/auth-service", () => ({
  requestPasswordRecovery: vi.fn(),
}));

describe("RecuperarSenhaPage", () => {
  beforeEach(() => {
    vi.mocked(requestPasswordRecovery).mockReset();
  });

  it("envia a solicitação pelo teclado e exibe confirmação neutra", async () => {
    vi.mocked(requestPasswordRecovery).mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<RecuperarSenhaPage />);

    expect(screen.getByRole("main").className).toContain("password-recovery-screen");
    const email = screen.getByLabelText("E-mail");
    await user.type(email, "cliente@example.test");
    await user.keyboard("{Enter}");

    await waitFor(() => {
      expect(requestPasswordRecovery).toHaveBeenCalledWith("cliente@example.test");
    });
    expect((await screen.findByRole("status")).textContent).toContain(
      "Se existir uma conta local, enviaremos instruções para este e-mail.",
    );
  });

  it("indica carregamento, mostra falha segura e permite reenvio", async () => {
    let resolveRequest!: () => void;
    vi.mocked(requestPasswordRecovery)
      .mockImplementationOnce(() => new Promise<void>((resolve) => { resolveRequest = resolve; }))
      .mockRejectedValueOnce(new ApiError({
        type: "urn:vistoria:problem:unavailable",
        title: "Indisponível",
        status: 503,
        detail: "Não foi possível processar a solicitação agora.",
      }))
      .mockResolvedValueOnce(undefined);
    const user = userEvent.setup();
    render(<RecuperarSenhaPage />);

    await user.type(screen.getByLabelText("E-mail"), "cliente@example.test");
    await user.click(screen.getByRole("button", { name: "Enviar instruções" }));
    expect((screen.getByRole("button", { name: "Enviando..." }) as HTMLButtonElement).disabled).toBe(true);
    resolveRequest();
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Se existir"));

    await user.click(screen.getByRole("button", { name: "Enviar novamente" }));
    await user.click(screen.getByRole("button", { name: "Enviar instruções" }));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Não foi possível processar a solicitação. Tente novamente.",
    );

    await user.click(screen.getByRole("button", { name: "Enviar instruções" }));
    await waitFor(() => expect(requestPasswordRecovery).toHaveBeenCalledTimes(3));
  });
});
