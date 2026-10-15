import { describe, expect, it } from "vitest";

import { resumoDaHome } from "./resumo-home";

describe("resumoDaHome", () => {
  it("separa em andamento e agendadas, como os filtros", () => {
    expect(resumoDaHome({ ativas: 2, agendadas: 1, concluidas: 0 })).toBe("2 em andamento · 1 agendada.");
    expect(resumoDaHome({ ativas: 1, agendadas: 0, concluidas: 3 })).toBe("1 vistoria em andamento.");
    expect(resumoDaHome({ ativas: 0, agendadas: 1, concluidas: 0 })).toBe("1 vistoria agendada.");
    expect(resumoDaHome({ ativas: 0, agendadas: 2, concluidas: 0 })).toBe("2 vistorias agendadas.");
  });

  it("sem nada em aberto, fala dos relatórios ou convida a começar", () => {
    expect(resumoDaHome({ ativas: 0, agendadas: 0, concluidas: 2 })).toBe("Seus relatórios estão prontos.");
    expect(resumoDaHome({ ativas: 0, agendadas: 0, concluidas: 0 })).toBe("Vamos começar sua primeira vistoria?");
  });

  it("com apontamentos a conferir, a saudação chama para a ação (F3)", () => {
    expect(resumoDaHome({ ativas: 2, agendadas: 1, concluidas: 0, pontosParaConferir: 3 })).toBe("Você tem 3 apontamentos para conferir.");
    expect(resumoDaHome({ ativas: 1, agendadas: 0, concluidas: 0, pontosParaConferir: 1 })).toBe("Você tem 1 apontamento para conferir.");
    expect(resumoDaHome({ ativas: 2, agendadas: 1, concluidas: 0, pontosParaConferir: 0 })).toBe("2 em andamento · 1 agendada.");
  });
});
