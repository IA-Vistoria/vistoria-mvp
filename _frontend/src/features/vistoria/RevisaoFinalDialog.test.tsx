import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { RevisaoFinalDialog, type ResumoRevisaoFinal } from "./RevisaoFinalDialog";

const resumo: ResumoRevisaoFinal = { ambientesTotal: 1, ambientesComEvidencia: 1,
  lacunas: [], confirmados: 1, contestados: 0, comContexto: 0, naoAvaliados: 0 };

describe("RevisaoFinalDialog — limite de foco", () => {
  it("mantém Tab dentro da revisão e devolve o foco ao gatilho", async () => {
    const user = userEvent.setup();
    const view = render(<><button>Origem</button></>);
    const origem = screen.getByRole("button", { name: "Origem" });
    origem.focus();
    view.rerender(<><button>Origem</button><RevisaoFinalDialog resumo={resumo} finalizando={false}
      onConfirmar={vi.fn()} onCancelar={vi.fn()} /></>);
    const dialog = screen.getByRole("dialog");
    const voltar = within(dialog).getByRole("button", { name: "Voltar ao checklist" });
    expect(document.activeElement).toBe(voltar);
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Finalizar vistoria" }));
    await user.tab();
    expect(document.activeElement).toBe(voltar);
    view.rerender(<><button>Origem</button></>);
    expect(document.activeElement).toBe(origem);
  });

  it("inclui ciência de parcialidade e ignora ação de finalizar desabilitada", async () => {
    const user = userEvent.setup();
    render(<><button>Fora</button><RevisaoFinalDialog resumo={{ ...resumo, naoAvaliados: 1 }} finalizando={false}
      onConfirmar={vi.fn()} onCancelar={vi.fn()} /></>);
    const dialog = screen.getByRole("dialog");
    await user.tab();
    expect(document.activeElement).toBe(within(dialog).getByRole("checkbox"));
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Voltar ao checklist" }));
    expect(within(dialog).getByRole("button", { name: "Gerar relatório parcial" })).toHaveProperty("disabled", true);
  });
});

describe("RevisaoFinalDialog — esclarecimentos por foto", () => {
  it("falha dispensada e comparação sem conclusão aparecem no resumo e exigem ciência", async () => {
    const user = userEvent.setup();
    render(<RevisaoFinalDialog resumo={{ ...resumo, inconclusivos: 1, dispensados: 2 }} finalizando={false}
      onConfirmar={vi.fn()} onCancelar={vi.fn()} />);
    const dialog = screen.getByRole("dialog");

    expect(within(dialog).getByText("1 esclarecimento por foto sem conclusão")).toBeDefined();
    expect(within(dialog).getByText("2 pontos seguiram sem esclarecimento")).toBeDefined();
    const finalizar = within(dialog).getByRole("button", { name: "Gerar relatório parcial" });
    expect(finalizar).toHaveProperty("disabled", true);
    await user.click(within(dialog).getByRole("checkbox"));
    expect(finalizar).toHaveProperty("disabled", false);
  });

  it("singular e ausência de esclarecimentos não mudam o fechamento atual", () => {
    render(<RevisaoFinalDialog resumo={{ ...resumo, dispensados: 1 }} finalizando={false} onConfirmar={vi.fn()} onCancelar={vi.fn()} />);
    expect(screen.getByText("1 ponto seguiu sem esclarecimento")).toBeDefined();
  });

  it("sem esclarecimentos pendentes o resumo antigo permanece completo e sem ciência", () => {
    render(<RevisaoFinalDialog resumo={resumo} finalizando={false} onConfirmar={vi.fn()} onCancelar={vi.fn()} />);
    expect(screen.queryByText(/esclarecimento/)).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.getByRole("button", { name: "Finalizar vistoria" })).toHaveProperty("disabled", false);
  });
});

describe("RevisaoFinalDialog — fechamento parcial explícito (U04)", () => {
  it("com lacuna o botão diz relatório parcial, explica a irreversibilidade e só habilita com a ciência", async () => {
    const user = userEvent.setup();
    render(<RevisaoFinalDialog resumo={{ ...resumo, ambientesTotal: 3, ambientesComEvidencia: 1, lacunas: [{ ambienteNome: "Cozinha", motivo: "sem fotos" }], naoAvaliados: 1 }}
      finalizando={false} onConfirmar={vi.fn()} onCancelar={vi.fn()} />);
    const dialog = screen.getByRole("dialog");

    expect(within(dialog).getByText("1 de 3 ambientes com fotos aproveitáveis")).toBeDefined();
    expect(within(dialog).getByText(/Depois de gerar o relatório parcial, ele não pode ser alterado/)).toBeDefined();
    expect(within(dialog).queryByRole("button", { name: /mesmo assim/i })).toBeNull();
    const gerar = within(dialog).getByRole("button", { name: "Gerar relatório parcial" });
    expect(gerar).toHaveProperty("disabled", true);
    await user.click(within(dialog).getByRole("checkbox"));
    expect(gerar).toHaveProperty("disabled", false);
  });

  it("sem lacunas o botão continua sendo Finalizar vistoria, sem consentimento extra", () => {
    render(<RevisaoFinalDialog resumo={resumo} finalizando={false} onConfirmar={vi.fn()} onCancelar={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Finalizar vistoria" })).toHaveProperty("disabled", false);
    expect(screen.queryByRole("button", { name: "Gerar relatório parcial" })).toBeNull();
  });
});
