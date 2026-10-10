import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api";
import { excluirConta } from "./profile-service";
import { ExcluirContaSheet } from "./ExcluirContaSheet";

vi.mock("./profile-service", () => ({
  excluirConta: vi.fn(),
}));

describe("ExcluirContaSheet", () => {
  const onClose = vi.fn();
  const onSucesso = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renderiza avisos e instruções de baixar relatórios", () => {
    render(<ExcluirContaSheet isLocal={true} onClose={onClose} onSucesso={onSucesso} />);

    expect(screen.getByRole("dialog")).toBeDefined();
    expect(screen.getByRole("heading", { name: "Excluir conta" })).toBeDefined();
    expect(screen.getByText(/Baixe seus relatórios antes/i)).toBeDefined();
    expect(screen.getByLabelText(/Digite EXCLUIR para confirmar/i)).toBeDefined();
    expect(screen.getByLabelText("Senha atual")).toBeDefined();
  });

  it("não exibe campo de senha quando for conta Google", () => {
    render(<ExcluirContaSheet isLocal={false} onClose={onClose} onSucesso={onSucesso} />);

    expect(screen.queryByLabelText("Senha atual")).toBeNull();
  });

  it("impede envio se confirmação for diferente de EXCLUIR", async () => {
    const user = userEvent.setup();
    render(<ExcluirContaSheet isLocal={true} onClose={onClose} onSucesso={onSucesso} />);

    await user.type(screen.getByLabelText(/Digite EXCLUIR para confirmar/i), "excluir");
    await user.type(screen.getByLabelText("Senha atual"), "minhasenha");
    await user.click(screen.getByRole("button", { name: /Excluir conta/i }));

    expect(screen.getByText("Digite EXCLUIR para confirmar.")).toBeDefined();
    expect(excluirConta).not.toHaveBeenCalled();
  });

  it("impede envio se conta for local e senha não for informada", async () => {
    const user = userEvent.setup();
    render(<ExcluirContaSheet isLocal={true} onClose={onClose} onSucesso={onSucesso} />);

    await user.type(screen.getByLabelText(/Digite EXCLUIR para confirmar/i), "EXCLUIR");
    await user.click(screen.getByRole("button", { name: /Excluir conta/i }));

    expect(screen.getByText("Senha atual é obrigatória.")).toBeDefined();
    expect(excluirConta).not.toHaveBeenCalled();
  });

  it("executa exclusão com sucesso para conta local e dispara onSucesso", async () => {
    const user = userEvent.setup();
    vi.mocked(excluirConta).mockResolvedValue(undefined);

    render(<ExcluirContaSheet isLocal={true} onClose={onClose} onSucesso={onSucesso} />);

    await user.type(screen.getByLabelText(/Digite EXCLUIR para confirmar/i), "EXCLUIR");
    await user.type(screen.getByLabelText("Senha atual"), "minhasenha123");
    await user.click(screen.getByRole("button", { name: /Excluir conta/i }));

    expect(excluirConta).toHaveBeenCalledWith({
      confirmacao: "EXCLUIR",
      senhaAtual: "minhasenha123",
    });
    expect(onSucesso).toHaveBeenCalled();
  });

  it("exibe mensagem de erro retornada pela API", async () => {
    const user = userEvent.setup();
    vi.mocked(excluirConta).mockRejectedValue(
      new ApiError({
        type: "urn:vistoria:problem:analysis-in-progress",
        status: 409,
        title: "Análise em andamento",
        detail: "Aguarde a análise terminar para excluir a conta.",
      }),
    );

    render(<ExcluirContaSheet isLocal={false} onClose={onClose} onSucesso={onSucesso} />);

    await user.type(screen.getByLabelText(/Digite EXCLUIR para confirmar/i), "EXCLUIR");
    await user.click(screen.getByRole("button", { name: /Excluir conta/i }));

    expect(await screen.findByText("Aguarde a análise terminar para excluir a conta.")).toBeDefined();
    expect(onSucesso).not.toHaveBeenCalled();
  });
});
