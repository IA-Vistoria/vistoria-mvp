import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api";
import { EditarEnderecoSheet } from "./EditarEnderecoSheet";

describe("EditarEnderecoSheet", () => {
  it("permite alterar endereço e submeter", async () => {
    const user = userEvent.setup();
    const onSalvar = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <EditarEnderecoSheet
        enderecoAtual="Rua Antiga, 10"
        onSalvar={onSalvar}
        onClose={onClose}
      />,
    );

    const input = screen.getByLabelText("Endereço");
    expect((input as HTMLInputElement).value).toBe("Rua Antiga, 10");

    await user.clear(input);
    await user.type(input, "Rua Nova, 20");
    await user.click(screen.getByRole("button", { name: "Salvar" }));

    expect(onSalvar).toHaveBeenCalledWith("Rua Nova, 20");
  });

  it("chama onClose ao clicar em Cancelar", async () => {
    const user = userEvent.setup();
    const onSalvar = vi.fn();
    const onClose = vi.fn();

    render(
      <EditarEnderecoSheet
        enderecoAtual="Rua Antiga, 10"
        onSalvar={onSalvar}
        onClose={onClose}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("mostra erro retornado da API", async () => {
    const user = userEvent.setup();
    const onSalvar = vi.fn().mockRejectedValue(
      new ApiError({
        type: "urn:vistoria:problem:report-finalized",
        title: "Relatório formalizado",
        status: 409,
        detail: "O relatório já foi formalizado e não pode ser alterado.",
      }),
    );
    const onClose = vi.fn();

    render(
      <EditarEnderecoSheet
        enderecoAtual="Rua Antiga, 10"
        onSalvar={onSalvar}
        onClose={onClose}
      />,
    );

    const input = screen.getByLabelText("Endereço");
    await user.clear(input);
    await user.type(input, "Rua Modificada, 30");
    await user.click(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByRole("alert")).toBeDefined();
    expect(screen.getByText("O relatório já foi formalizado e não pode ser alterado.")).toBeDefined();
  });
});
