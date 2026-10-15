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

    expect(onSalvar).toHaveBeenCalledWith("Rua Nova, 20", null);
  });

  it("permite alterar data e hora da vistoria", async () => {
    const user = userEvent.setup();
    const onSalvar = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <EditarEnderecoSheet
        enderecoAtual="Rua Antiga, 10"
        dataVistoriaAtual="2026-10-15T14:30:00Z"
        onSalvar={onSalvar}
        onClose={onClose}
      />,
    );

    const dateInput = screen.getByLabelText("Data e hora agendadas para a vistoria (opcional)");
    // 14:30Z é 11:30 em São Paulo, o fuso em que o app mostra e edita o horário.
    expect((dateInput as HTMLInputElement).value).toBe("2026-10-15T11:30");

    await user.clear(dateInput);
    await user.type(dateInput, "2026-11-20T10:00");
    await user.click(screen.getByRole("button", { name: "Salvar" }));

    expect(onSalvar).toHaveBeenCalledWith(
      "Rua Antiga, 10",
      "2026-11-20T13:00:00.000Z",
    );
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
