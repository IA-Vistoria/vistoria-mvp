import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api";
import { getSession } from "@/lib/auth";
import { AuthForm } from "./AuthForm";
import { login, register } from "./auth-service";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
}));

const clientSession = {
  token: "jwt",
  tipo: "Bearer",
  usuarioId: 1,
  nome: "João",
  perfil: "ROLE_CLIENTE" as const,
};

vi.mock("./auth-service", () => ({
  login: vi.fn(),
  register: vi.fn(),
}));

describe("AuthForm", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/login");
    replace.mockReset();
    vi.mocked(login).mockReset();
    vi.mocked(register).mockReset();
  });

  it("entra e vai para a home, sem distinção de papel", async () => {
    vi.mocked(login).mockResolvedValue(clientSession);
    const user = userEvent.setup();
    render(<AuthForm mode="login" />);

    await user.type(screen.getByLabelText("E-mail"), "cliente@exemplo.com");
    await user.type(screen.getByLabelText("Senha"), "segredo123");
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
    expect(getSession()?.usuarioId).toBe(1);
  });

  it("sempre envia cadastro público como cliente e segue pro onboarding", async () => {
    vi.mocked(register).mockResolvedValue(clientSession);
    const user = userEvent.setup();
    render(<AuthForm mode="register" />);

    await user.type(screen.getByLabelText("Nome completo"), "Ana Cliente");
    await user.type(screen.getByLabelText("E-mail"), "ana@exemplo.com");
    await user.type(screen.getByLabelText("Senha"), "segredo123");
    await user.click(screen.getByRole("button", { name: "Criar conta" }));

    await waitFor(() => expect(register).toHaveBeenCalledWith({
      nome: "Ana Cliente",
      email: "ana@exemplo.com",
      senha: "segredo123",
      perfil: "ROLE_CLIENTE",
    }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/onboarding"));
  });

  it("limpa somente a senha após erro de cadastro", async () => {
    vi.mocked(register).mockRejectedValue(new ApiError({
      type: "urn:vistoria:problem:validation-error",
      title: "Dados inválidos",
      status: 422,
      detail: "Revise os dados informados.",
    }));
    const user = userEvent.setup();
    render(<AuthForm mode="register" />);

    await user.type(screen.getByLabelText("Nome completo"), "Ana Cliente");
    await user.type(screen.getByLabelText("E-mail"), "ana@exemplo.com");
    const senha = screen.getByLabelText("Senha") as HTMLInputElement;
    await user.type(senha, "segredo123");
    await user.click(screen.getByRole("button", { name: "Criar conta" }));

    expect(await screen.findByRole("alert")).toBeDefined();
    expect(senha.value).toBe("");
    expect((screen.getByLabelText("Nome completo") as HTMLInputElement).value).toBe("Ana Cliente");
    expect((screen.getByLabelText("E-mail") as HTMLInputElement).value).toBe("ana@exemplo.com");
  });

  it("exibe o aviso de sessão expirada na tela de login", async () => {
    window.history.replaceState(null, "", "/login?motivo=sessao-expirada");

    render(<AuthForm mode="login" />);

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Sua sessão expirou. Entre novamente para continuar.",
    );
  });

  it("não apresenta escolha de perfil nem campos profissionais no cadastro", () => {
    render(<AuthForm mode="register" />);

    expect(screen.queryByLabelText("Perfil")).toBeNull();
    expect(screen.queryByLabelText("CREA")).toBeNull();
    expect(screen.queryByLabelText("Código de convite")).toBeNull();
    expect(screen.queryByText(/engenheir/i)).toBeNull();
  });

  it("segue o texto do protótipo na tela de login", () => {
    render(<AuthForm mode="login" />);

    expect(
      screen.getByText("Entre para continuar a vistoria do seu imóvel ou criar a primeira."),
    ).toBeDefined();
  });

  it.each([409, 422])("preserva campos não sensíveis após erro %s", async (status) => {
    vi.mocked(login).mockRejectedValue(
      new ApiError({
        type: "urn:vistoria:problem:auth",
        title: "Não foi possível entrar",
        status,
        detail: "Revise os dados informados.",
      }),
    );
    const user = userEvent.setup();
    render(<AuthForm mode="login" />);

    await user.type(screen.getByLabelText("E-mail"), "pessoa@exemplo.com");
    await user.type(screen.getByLabelText("Senha"), "segredo123");
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Revise os dados informados.",
    );
    expect((screen.getByLabelText("E-mail") as HTMLInputElement).value).toBe(
      "pessoa@exemplo.com",
    );
  });
});
