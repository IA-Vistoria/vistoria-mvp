import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api";
import { setSession } from "@/lib/auth";
import { trocarSenha } from "./profile-service";
import { TrocarSenhaSheet } from "./TrocarSenhaSheet";

vi.mock("@/lib/auth", () => ({
  setSession: vi.fn(),
}));

vi.mock("./profile-service", () => ({
  trocarSenha: vi.fn(),
}));

describe("TrocarSenhaSheet", () => {
  const onClose = vi.fn();
  const onSucesso = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renderiza campos de senha e botões", () => {
    render(<TrocarSenhaSheet onClose={onClose} onSucesso={onSucesso} />);

    expect(screen.getByRole("dialog")).toBeDefined();
    expect(screen.getByRole("heading", { name: "Trocar senha" })).toBeDefined();
    expect(screen.getByLabelText("Senha atual")).toBeDefined();
    expect(screen.getByLabelText("Nova senha")).toBeDefined();
    expect(screen.getByLabelText("Confirmar nova senha")).toBeDefined();
    expect(screen.getByRole("button", { name: "Salvar senha" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeDefined();
  });

  it("impede envio se nova senha tiver menos de 8 caracteres", async () => {
    const user = userEvent.setup();
    render(<TrocarSenhaSheet onClose={onClose} onSucesso={onSucesso} />);

    await user.type(screen.getByLabelText("Senha atual"), "senhaAtual123");
    await user.type(screen.getByLabelText("Nova senha"), "curta");
    await user.type(screen.getByLabelText("Confirmar nova senha"), "curta");
    await user.click(screen.getByRole("button", { name: "Salvar senha" }));

    expect(screen.getByText("A nova senha deve ter no mínimo 8 caracteres.")).toBeDefined();
    expect(trocarSenha).not.toHaveBeenCalled();
  });

  it("impede envio se confirmação for diferente da nova senha", async () => {
    const user = userEvent.setup();
    render(<TrocarSenhaSheet onClose={onClose} onSucesso={onSucesso} />);

    await user.type(screen.getByLabelText("Senha atual"), "senhaAtual123");
    await user.type(screen.getByLabelText("Nova senha"), "novaSenhaSegura456");
    await user.type(screen.getByLabelText("Confirmar nova senha"), "outraSenhaDiferente");
    await user.click(screen.getByRole("button", { name: "Salvar senha" }));

    expect(screen.getByText("A confirmação não coincide com a nova senha.")).toBeDefined();
    expect(trocarSenha).not.toHaveBeenCalled();
  });

  it("chama API com sucesso, atualiza sessão e dispara onSucesso", async () => {
    const user = userEvent.setup();
    vi.mocked(trocarSenha).mockResolvedValue({
      token: "novo-token-jwt",
      tipo: "Bearer",
      usuarioId: 10,
      nome: "Usuário Teste",
      perfil: "ROLE_CLIENTE",
    });

    render(<TrocarSenhaSheet onClose={onClose} onSucesso={onSucesso} />);

    await user.type(screen.getByLabelText("Senha atual"), "senhaAtual123");
    await user.type(screen.getByLabelText("Nova senha"), "novaSenhaSegura456");
    await user.type(screen.getByLabelText("Confirmar nova senha"), "novaSenhaSegura456");
    await user.click(screen.getByRole("button", { name: "Salvar senha" }));

    expect(trocarSenha).toHaveBeenCalledWith({
      senhaAtual: "senhaAtual123",
      novaSenha: "novaSenhaSegura456",
    });
    expect(setSession).toHaveBeenCalledWith({
      token: "novo-token-jwt",
      tipo: "Bearer",
      usuarioId: 10,
      nome: "Usuário Teste",
      perfil: "ROLE_CLIENTE",
    });
    expect(onSucesso).toHaveBeenCalledWith("Senha alterada. Outros aparelhos foram desconectados.");
  });

  it("exibe mensagem de erro retornada pela API ao falhar", async () => {
    const user = userEvent.setup();
    vi.mocked(trocarSenha).mockRejectedValue(
      new ApiError({
        type: "urn:vistoria:problem:validation-error",
        status: 422,
        title: "Dados inválidos",
        detail: "Senha atual incorreta.",
      }),
    );

    render(<TrocarSenhaSheet onClose={onClose} onSucesso={onSucesso} />);

    await user.type(screen.getByLabelText("Senha atual"), "senhaErrada123");
    await user.type(screen.getByLabelText("Nova senha"), "novaSenhaSegura456");
    await user.type(screen.getByLabelText("Confirmar nova senha"), "novaSenhaSegura456");
    await user.click(screen.getByRole("button", { name: "Salvar senha" }));

    expect(await screen.findByText("Senha atual incorreta.")).toBeDefined();
    expect(onSucesso).not.toHaveBeenCalled();
  });
});
