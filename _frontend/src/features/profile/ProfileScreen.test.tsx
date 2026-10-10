import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getSession, removeSession, setSession } from "@/lib/auth";
import { atualizarPerfil, buscarPerfil } from "./profile-service";
import { ProfileScreen } from "./ProfileScreen";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
}));

vi.mock("@/lib/auth", () => ({
  getSession: vi.fn(),
  setSession: vi.fn(),
  removeSession: vi.fn(),
}));

vi.mock("./profile-service", () => ({
  buscarPerfil: vi.fn(),
  atualizarPerfil: vi.fn(),
}));

describe("ProfileScreen", () => {
  beforeEach(() => {
    replace.mockReset();
    vi.mocked(removeSession).mockReset();
    vi.mocked(getSession).mockReturnValue({
      token: "token",
      tipo: "Bearer",
      usuarioId: 7,
      nome: "Cliente Vistoria",
      perfil: "ROLE_CLIENTE",
    });
    vi.mocked(buscarPerfil).mockResolvedValue({
      id: 7,
      nome: "Cliente Vistoria",
      email: "cliente@teste.com",
      provedorLogin: "LOCAL",
      criadoEm: "2026-10-01T10:00:00Z",
    });
  });

  it("apresenta identidade, itens futuros honestos e faz logout acessível", () => {
    render(<ProfileScreen />);

    expect(screen.getByRole("main").className).toContain("profile-screen");
    expect(screen.getByRole("heading", { name: "Perfil" })).toBeTruthy();
    expect(screen.getByText("Cliente Vistoria")).toBeTruthy();
    expect(screen.queryByText(/Ainda não disponível/i)).toBeNull();
    expect(screen.queryByText(/Ainda não disponíveis/i)).toBeNull();
    expect(screen.queryByText("Lembretes")).toBeNull();
    expect(screen.queryByText("Prazo de garantia")).toBeNull();
    expect(screen.queryByText("Meus imóveis")).toBeNull();
    expect(screen.getByRole("link", { name: /ajuda/i })).toBeTruthy();
    expect(screen.getByRole("link", { name: /privacidade/i })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Sair da conta" }));

    expect(removeSession).toHaveBeenCalledOnce();
    expect(replace).toHaveBeenCalledWith("/login");
  });

  it("busca perfil real e exibe dados e provedor de login LOCAL", async () => {
    vi.mocked(buscarPerfil).mockResolvedValue({
      id: 7,
      nome: "Cliente Silva",
      email: "cliente@teste.com",
      provedorLogin: "LOCAL",
      criadoEm: "2026-10-01T10:00:00Z",
    });

    render(<ProfileScreen />);

    expect(await screen.findByText("Cliente Silva")).toBeDefined();
    expect(screen.getByText("cliente@teste.com")).toBeDefined();
    expect(screen.getByText("Entra com e-mail e senha")).toBeDefined();
  });

  it("permite editar o nome através da folha e atualiza sessão", async () => {
    const user = userEvent.setup();
    vi.mocked(buscarPerfil).mockResolvedValue({
      id: 7,
      nome: "Nome Antigo",
      email: "cliente@teste.com",
      provedorLogin: "GOOGLE",
      criadoEm: "2026-10-01T10:00:00Z",
    });
    vi.mocked(atualizarPerfil).mockResolvedValue({
      id: 7,
      nome: "Nome Novo",
      email: "cliente@teste.com",
      provedorLogin: "GOOGLE",
      criadoEm: "2026-10-01T10:00:00Z",
    });

    render(<ProfileScreen />);

    expect(await screen.findByText("Entra com Google")).toBeDefined();
    const editarBtn = screen.getByRole("button", { name: "Editar nome" });
    await user.click(editarBtn);

    expect(screen.getByRole("dialog")).toBeDefined();
    const input = screen.getByLabelText("Nome");
    expect((input as HTMLInputElement).value).toBe("Nome Antigo");

    await user.clear(input);
    await user.type(input, "Nome Novo");
    await user.click(screen.getByRole("button", { name: "Salvar" }));

    expect(atualizarPerfil).toHaveBeenCalledWith({ nome: "Nome Novo" });
    expect(setSession).toHaveBeenCalledWith(expect.objectContaining({ nome: "Nome Novo" }));
    expect(await screen.findByText("Nome Novo")).toBeDefined();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("não exibe opção de trocar senha para contas GOOGLE", async () => {
    vi.mocked(buscarPerfil).mockResolvedValue({
      id: 7,
      nome: "Google User",
      email: "google@teste.com",
      provedorLogin: "GOOGLE",
      criadoEm: "2026-10-01T10:00:00Z",
    });

    render(<ProfileScreen />);

    expect(await screen.findByText("Entra com Google")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Trocar senha" })).toBeNull();
  });

  it("exibe opção de trocar senha para contas LOCAL e permite abrir folha", async () => {
    const user = userEvent.setup();
    vi.mocked(buscarPerfil).mockResolvedValue({
      id: 7,
      nome: "Local User",
      email: "local@teste.com",
      provedorLogin: "LOCAL",
      criadoEm: "2026-10-01T10:00:00Z",
    });

    render(<ProfileScreen />);

    expect(await screen.findByText("Entra com e-mail e senha")).toBeDefined();
    const trocarSenhaBtn = screen.getByRole("button", { name: /Trocar senha/i });
    await user.click(trocarSenhaBtn);

    expect(screen.getByRole("dialog")).toBeDefined();
    expect(screen.getByLabelText("Senha atual")).toBeDefined();
  });

  it("exibe opção de excluir conta em vermelho e permite abrir folha de exclusão", async () => {
    const user = userEvent.setup();
    render(<ProfileScreen />);

    const excluirBtn = screen.getByRole("button", { name: /Excluir conta/i });
    expect(excluirBtn).toBeDefined();

    await user.click(excluirBtn);

    expect(screen.getByRole("dialog")).toBeDefined();
    expect(screen.getByRole("heading", { name: "Excluir conta" })).toBeDefined();
    expect(screen.getByText(/Baixe seus relatórios antes/i)).toBeDefined();
  });
});
