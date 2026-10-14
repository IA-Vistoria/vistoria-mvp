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
    expect(within(dialog).getByRole("button", { name: "Finalizar mesmo assim" })).toHaveProperty("disabled", true);
  });
});
