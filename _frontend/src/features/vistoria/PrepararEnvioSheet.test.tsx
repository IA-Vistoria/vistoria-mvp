import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PrepararEnvioSheet } from "./PrepararEnvioSheet";

function renderSheet(overrides: Partial<Parameters<typeof PrepararEnvioSheet>[0]> = {}) {
  const props = {
    mensagemInicial: "Olá! Segue o relatório.",
    operacao: "idle" as const,
    podeCompartilhar: true,
    onBaixar: vi.fn().mockResolvedValue({ tipo: "ok", mensagem: "PDF baixado." }),
    onCompartilhar: vi.fn().mockResolvedValue({ tipo: "ok", mensagem: "Compartilhamento concluído no app escolhido. Confira nele se a mensagem foi enviada." }),
    onClose: vi.fn(),
    ...overrides,
  };
  render(<PrepararEnvioSheet {...props} />);
  return props;
}

describe("PrepararEnvioSheet", () => {
  it("mantém Tab dentro do diálogo e restaura o foco ao fechar", async () => {
    const user = userEvent.setup();
    const view = render(<><button>Origem</button></>);
    const origem = screen.getByRole("button", { name: "Origem" });
    origem.focus();
    view.rerender(<><button>Origem</button><PrepararEnvioSheet mensagemInicial="Mensagem" operacao="idle"
      podeCompartilhar={false} onBaixar={vi.fn()} onCompartilhar={vi.fn()} onClose={vi.fn()} /></>);
    const dialog = screen.getByRole("dialog");
    const campo = within(dialog).getByRole("textbox");
    expect(document.activeElement).toBe(campo);
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Fechar" }));
    await user.tab();
    expect(document.activeElement).toBe(campo);
    view.rerender(<><button>Origem</button></>);
    expect(document.activeElement).toBe(origem);
  });

  afterEach(() => {
    Reflect.deleteProperty(navigator, "clipboard");
  });

  it("mostra a mensagem editável e deixa claro que o app não envia", () => {
    renderSheet();
    const dialog = screen.getByRole("dialog", { name: "Preparar envio" });
    expect((screen.getByLabelText("Mensagem para a construtora") as HTMLTextAreaElement).value).toBe("Olá! Segue o relatório.");
    expect(dialog.textContent).toContain("O app não envia mensagens nem confirma o recebimento.");
  });

  it("cópia indisponível não diz que copiou e orienta a copiar manualmente", async () => {
    const user = userEvent.setup();
    // userEvent instala um clipboard próprio; o cenário exige a API ausente.
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined });
    renderSheet();
    await user.click(screen.getByRole("button", { name: "Copiar mensagem" }));
    expect(screen.getByRole("status").textContent).toBe("Não foi possível copiar automaticamente. Selecione o texto e copie manualmente.");
    expect(screen.queryByText(/copiada/)).toBeNull();
  });

  it("cópia usa o texto editado e só confirma após sucesso", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    renderSheet();
    const campo = screen.getByLabelText("Mensagem para a construtora");
    await user.clear(campo);
    await user.type(campo, "Texto meu");
    await user.click(screen.getByRole("button", { name: "Copiar mensagem" }));
    expect(writeText).toHaveBeenCalledWith("Texto meu");
    expect(screen.getByRole("status").textContent).toBe("Mensagem copiada.");
  });

  it("compartilhar envia o texto editado e nunca afirma entrega", async () => {
    const user = userEvent.setup();
    const props = renderSheet();
    const campo = screen.getByLabelText("Mensagem para a construtora");
    await user.type(campo, " Obrigado.");
    await user.click(screen.getByRole("button", { name: "Compartilhar PDF e mensagem" }));
    expect(props.onCompartilhar).toHaveBeenCalledWith("Olá! Segue o relatório. Obrigado.");
    expect(screen.getByRole("status").textContent)
      .toBe("Compartilhamento concluído no app escolhido. Confira nele se a mensagem foi enviada.");
  });

  it("cancelamento do compartilhamento é informado sem erro", async () => {
    const user = userEvent.setup();
    renderSheet({ onCompartilhar: vi.fn().mockResolvedValue({ tipo: "cancelado", mensagem: "Compartilhamento cancelado." }) });
    await user.click(screen.getByRole("button", { name: "Compartilhar PDF e mensagem" }));
    expect(screen.getByRole("status").textContent).toBe("Compartilhamento cancelado.");
  });

  it("bloqueia novas ações enquanto uma operação está em andamento", () => {
    const props = renderSheet({ operacao: "download" });
    const baixar = screen.getByRole("button", { name: "Gerando PDF…" });
    expect(baixar).toHaveProperty("disabled", true);
    expect(screen.getByRole("button", { name: "Compartilhar PDF e mensagem" })).toHaveProperty("disabled", true);
    fireEvent.click(baixar);
    expect(props.onBaixar).not.toHaveBeenCalled();
  });

  it("sem suporte a compartilhar arquivo oferece só baixar e copiar", () => {
    renderSheet({ podeCompartilhar: false });
    expect(screen.queryByRole("button", { name: "Compartilhar PDF e mensagem" })).toBeNull();
    expect(screen.getByRole("button", { name: "Baixar PDF" })).toBeDefined();
  });

  it("fechar com Escape preserva a tela e não aciona exportação", async () => {
    const props = renderSheet();
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(props.onClose).toHaveBeenCalled());
    expect(props.onBaixar).not.toHaveBeenCalled();
  });
});
