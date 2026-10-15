import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AgendaVistoria } from "./AgendaVistoria";

// Quinta, 15/10/2026 às 15:30 em São Paulo.
const AGORA = new Date("2026-10-15T18:30:00Z");
const ROTULO_CAMPO = "Data e hora agendadas para a vistoria (opcional)";

function renderAgenda(valor = "", onChange = vi.fn()) {
  render(<AgendaVistoria idCampo="campo-data" valor={valor} onChange={onChange} agora={AGORA} />);
  return onChange;
}

describe("AgendaVistoria", () => {
  it("mostra 14 dias a partir de hoje, com Hoje e Amanhã", () => {
    renderAgenda();
    const dias = within(screen.getByRole("group", { name: "Dia da vistoria" })).getAllByRole("button");
    expect(dias).toHaveLength(14);
    expect(dias[0].textContent).toContain("Hoje");
    expect(dias[1].textContent).toContain("Amanhã");
    expect(dias[1].getAttribute("aria-label")).toBe("Sexta, 16 de outubro");
  });

  it("escolher o dia sem horário marca 09:00 por padrão", () => {
    const onChange = renderAgenda();
    fireEvent.click(screen.getByRole("button", { name: "Sexta, 16 de outubro" }));
    expect(onChange).toHaveBeenCalledWith("2026-10-16T09:00");
  });

  it("trocar o horário mantém o dia escolhido", () => {
    const onChange = renderAgenda("2026-10-16T09:00");
    expect(screen.getByRole("button", { name: "Sexta, 16 de outubro" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "14:00" }));
    expect(onChange).toHaveBeenCalledWith("2026-10-16T14:00");
  });

  it("horários que já passaram hoje ficam indisponíveis", () => {
    renderAgenda("2026-10-15T16:00");
    expect((screen.getByRole("button", { name: "15:00" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "16:00" }) as HTMLButtonElement).disabled).toBe(false);
  });

  describe("hoje nunca recebe um horário que já passou", () => {
    // Quinta, 15/10/2026 às 16:30 em São Paulo: 09:00 a 16:00 já passaram, 17:00 é o único restante.
    const TARDE = new Date("2026-10-15T19:30:00Z");
    // Quinta, 15/10/2026 às 21:00 em São Paulo: não sobra nenhum horário da grade.
    const NOITE = new Date("2026-10-16T00:00:00Z");
    const HOJE = "Quinta, 15 de outubro";

    function renderEm(agora: Date, valor = "", onChange = vi.fn()) {
      render(<AgendaVistoria idCampo="campo-data" valor={valor} onChange={onChange} agora={agora} />);
      return onChange;
    }

    it("escolher Hoje sem horário vai para o primeiro horário ainda disponível, não para 09:00", () => {
      const onChange = renderEm(TARDE);
      fireEvent.click(screen.getByRole("button", { name: HOJE }));
      expect(onChange).toHaveBeenCalledWith("2026-10-15T17:00");
    });

    it("trocar para Hoje com um horário que já passou leva ao primeiro disponível", () => {
      const onChange = renderEm(AGORA, "2026-10-16T09:00");
      fireEvent.click(screen.getByRole("button", { name: HOJE }));
      expect(onChange).toHaveBeenCalledWith("2026-10-15T16:00");
    });

    it("trocar para Hoje mantém o horário escolhido se ele ainda não passou", () => {
      const onChange = renderEm(AGORA, "2026-10-16T17:00");
      fireEvent.click(screen.getByRole("button", { name: HOJE }));
      expect(onChange).toHaveBeenCalledWith("2026-10-15T17:00");
    });

    it("sem horário restante, Hoje fica indisponível e a tela manda escolher outro dia", () => {
      const onChange = renderEm(NOITE);
      const hoje = screen.getByRole("button", { name: HOJE }) as HTMLButtonElement;
      expect(hoje.disabled).toBe(true);
      expect(screen.getByText("Hoje não há mais horários. Escolha outro dia.")).toBeDefined();
      fireEvent.click(hoje);
      expect(onChange).not.toHaveBeenCalled();
    });

    it("com horário restante, a instrução de trocar de dia não aparece", () => {
      renderEm(TARDE);
      expect(screen.queryByText(/não há mais horários/)).toBeNull();
    });
  });

  it("resume o agendamento em português e permite ficar sem data", () => {
    const onChange = renderAgenda("2026-10-16T10:30");
    expect(screen.getByText("Sex, 16 de out · 10:30")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Sem data por enquanto" }));
    expect(onChange).toHaveBeenCalledWith("");
  });

  it("sem data, explica que dá para agendar depois", () => {
    renderAgenda("");
    expect(screen.getByRole("button", { name: "Sem data por enquanto" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText(/Você pode agendar depois/)).toBeDefined();
  });

  it("outra data e hora continua no campo nativo com o mesmo rótulo", () => {
    const onChange = renderAgenda();
    fireEvent.change(screen.getByLabelText(ROTULO_CAMPO), { target: { value: "2026-12-01T07:45" } });
    expect(onChange).toHaveBeenCalledWith("2026-12-01T07:45");
  });
});
