import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api";
import { getSession } from "@/lib/auth";
import { AuthForm } from "./AuthForm";
import { getPublicConfig, login, loginDemo, loginGoogle, register } from "./auth-service";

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
  loginDemo: vi.fn(),
  loginGoogle: vi.fn(),
  getPublicConfig: vi.fn(),
}));

// O botão real carrega o script do Google Identity Services (fora do
// escopo de um teste unitário) — aqui um estímulo simples chama o
// callback de credencial diretamente.
vi.mock("./GoogleSignInButton", () => ({
  GoogleSignInButton: ({ onCredential }: { onCredential: (idToken: string) => void }) => (
    <button type="button" onClick={() => onCredential("id-token-google-fake")}>
      Entrar com o Google
    </button>
  ),
}));

describe("AuthForm", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/login");
    replace.mockReset();
    vi.mocked(login).mockReset();
    vi.mocked(register).mockReset();
    vi.mocked(loginDemo).mockReset();
    vi.mocked(loginGoogle).mockReset();
    vi.mocked(getPublicConfig).mockReset();
    vi.mocked(getPublicConfig).mockResolvedValue({ demoMode: false });
  });

  it("entra e vai para a home", async () => {
    vi.mocked(login).mockResolvedValue(clientSession);
    const user = userEvent.setup();
    render(<AuthForm mode="login" />);

    await user.type(screen.getByLabelText("E-mail"), "cliente@exemplo.com");
    await user.type(screen.getByLabelText("Senha"), "segredo123");
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
    expect(getSession()?.usuarioId).toBe(1);
  });

  it("envia somente nome, email e senha no cadastro e segue pro onboarding", async () => {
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

  it("não mostra o botão de demo quando o modo demo está desligado", async () => {
    render(<AuthForm mode="login" />);

    await waitFor(() => expect(getPublicConfig).toHaveBeenCalled());
    expect(screen.queryByRole("button", { name: "Entrar como demo" })).toBeNull();
  });

  it("mostra o botão de demo e leva pro onboarding, igual um cadastro novo", async () => {
    vi.mocked(getPublicConfig).mockResolvedValue({ demoMode: true });
    vi.mocked(loginDemo).mockResolvedValue(clientSession);
    const user = userEvent.setup();
    render(<AuthForm mode="login" />);

    const demoButton = await screen.findByRole("button", { name: "Entrar como demo" });
    await user.click(demoButton);

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/onboarding"));
    expect(getSession()?.usuarioId).toBe(1);
  });

  it("não mostra o botão de demo na tela de cadastro mesmo com o modo ligado", async () => {
    vi.mocked(getPublicConfig).mockResolvedValue({ demoMode: true });
    render(<AuthForm mode="register" />);

    expect(screen.queryByRole("button", { name: "Entrar como demo" })).toBeNull();
  });

  it("mantém o acesso do Google visível, mas desabilitado sem client-id", async () => {
    render(<AuthForm mode="login" />);

    await waitFor(() => expect(getPublicConfig).toHaveBeenCalled());
    const googleButton = screen.getByRole("button", { name: "Entrar com o Google" }) as HTMLButtonElement;
    expect(googleButton.disabled).toBe(true);
    expect(screen.getByText("Disponível quando o login Google estiver configurado.")).toBeDefined();
  });

  it("entra com o Google e vai pra home quando a conta já existe", async () => {
    vi.mocked(getPublicConfig).mockResolvedValue({ demoMode: false, googleClientId: "client-id.apps.googleusercontent.com" });
    vi.mocked(loginGoogle).mockResolvedValue({ ...clientSession, criadoAgora: false });
    const user = userEvent.setup();
    render(<AuthForm mode="login" />);

    const googleButton = await screen.findByRole("button", { name: "Entrar com o Google" });
    await user.click(googleButton);

    expect(loginGoogle).toHaveBeenCalledWith("id-token-google-fake");
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
    expect(getSession()?.usuarioId).toBe(1);
  });

  it("entra com o Google e vai pro onboarding quando a conta acabou de ser criada", async () => {
    vi.mocked(getPublicConfig).mockResolvedValue({ demoMode: false, googleClientId: "client-id.apps.googleusercontent.com" });
    vi.mocked(loginGoogle).mockResolvedValue({ ...clientSession, criadoAgora: true });
    const user = userEvent.setup();
    render(<AuthForm mode="register" />);

    const googleButton = await screen.findByRole("button", { name: "Entrar com o Google" });
    await user.click(googleButton);

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/onboarding"));
  });

  it("mostra erro quando o login com Google falha", async () => {
    vi.mocked(getPublicConfig).mockResolvedValue({ demoMode: false, googleClientId: "client-id.apps.googleusercontent.com" });
    vi.mocked(loginGoogle).mockRejectedValue(
      new ApiError({
        type: "urn:vistoria:problem:auth",
        title: "Não foi possível entrar",
        status: 401,
        detail: "Token do Google inválido ou expirado",
      }),
    );
    const user = userEvent.setup();
    render(<AuthForm mode="login" />);

    const googleButton = await screen.findByRole("button", { name: "Entrar com o Google" });
    await user.click(googleButton);

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Token do Google inválido ou expirado",
    );
    expect(replace).not.toHaveBeenCalled();
  });

  it("segue o texto do protótipo na tela de login", () => {
    render(<AuthForm mode="login" />);

    expect(screen.getByRole("main").classList.contains("auth-screen")).toBe(true);
    expect(screen.getByRole("heading", { name: /Vistoria com olho técnico/ })).toBeDefined();
    expect(screen.queryByText("Entre para continuar a vistoria do seu imóvel ou criar a primeira.")).toBeNull();
  });

  it("mostra Google antes do link secundário de criar conta", async () => {
    render(<AuthForm mode="login" />);
    const google = await screen.findByRole("button", { name: "Entrar com o Google" });
    const create = screen.getByRole("link", { name: "Criar conta" });
    expect(google.compareDocumentPosition(create) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(create.classList.contains("button")).toBe(false);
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
  it("mantém login por senha quando a configuração pública falha", async () => {
    vi.mocked(getPublicConfig).mockRejectedValue(new Error("Configuração indisponível"));
    vi.mocked(login).mockResolvedValue(clientSession);
    const user = userEvent.setup();
    render(<AuthForm mode="login" />);
    await waitFor(() => expect(getPublicConfig).toHaveBeenCalled());
    expect(screen.queryByRole("button", { name: "Entrar como demo" })).toBeNull();
    const googleButton = screen.getByRole("button", { name: "Entrar com o Google" }) as HTMLButtonElement;
    expect(googleButton.disabled).toBe(true);
    await user.type(screen.getByLabelText("E-mail"), "cliente@exemplo.com");
    await user.type(screen.getByLabelText("Senha"), "segredo123");
    await user.click(screen.getByRole("button", { name: "Entrar" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
    expect(getSession()).toEqual(clientSession);
  });

  it.each([401, 500])("não cria sessão nem navega após falha de login %s", async (status) => {
    vi.mocked(login).mockRejectedValue(new ApiError({
      type: "urn:vistoria:problem:unauthorized", title: "Falha de acesso", status,
      detail: "Não foi possível autenticar.",
    }));
    const user = userEvent.setup();
    render(<AuthForm mode="login" />);
    await user.type(screen.getByLabelText("E-mail"), "cliente@exemplo.com");
    await user.type(screen.getByLabelText("Senha"), "segredo123");
    await user.click(screen.getByRole("button", { name: "Entrar" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Não foi possível autenticar.");
    expect(getSession()).toBeNull();
    expect(replace).not.toHaveBeenCalled();
    expect((screen.getByLabelText("Senha") as HTMLInputElement).value).toBe("");
  });

  it("não cria sessão quando demo está indisponível e permite nova tentativa", async () => {
    vi.mocked(getPublicConfig).mockResolvedValue({ demoMode: true });
    vi.mocked(loginDemo).mockRejectedValue(new ApiError({
      type: "urn:vistoria:problem:unauthorized", title: "Não autenticado", status: 401,
      detail: "Conta demo ainda não disponível.",
    }));
    const user = userEvent.setup();
    render(<AuthForm mode="login" />);
    await user.click(await screen.findByRole("button", { name: "Entrar como demo" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Conta demo ainda não disponível.");
    expect(getSession()).toBeNull();
    expect(replace).not.toHaveBeenCalled();
    expect((screen.getByRole("button", { name: "Entrar como demo" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("exibe link para a política de privacidade no cadastro e login", () => {
    render(<AuthForm mode="register" />);
    const link = screen.getByRole("link", { name: /política de privacidade/i });
    expect(link).toBeDefined();
    expect(link.getAttribute("href")).toBe("/privacidade");
  });

});
