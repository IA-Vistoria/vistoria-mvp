import { describe, expect, it } from "vitest";

import { calcularPrazoReclamacao } from "./prazos";

describe("calcularPrazoReclamacao (AG5)", () => {
  it("calcula limite de 90 dias com virada de ano no fuso America/Sao_Paulo", () => {
    // 15/10/2026 + 90 dias = 13/01/2027
    const vistoria = { dataVistoria: "2026-10-15T13:30:00Z", dataConclusao: null };
    const agoraAntes = new Date("2026-11-20T12:00:00Z");

    const resultado = calcularPrazoReclamacao(vistoria, agoraAntes);

    expect(resultado).not.toBeNull();
    expect(resultado?.dataLimiteFormatada).toBe("13/01/2027");
    expect(resultado?.expirado).toBe(false);
    expect(resultado?.mensagemHome).toBe("Prazo para defeitos aparentes: até 13/01/2027");
  });

  it("calcula limite com virada de mês e ano bissexto/não bissexto corretamente", () => {
    // 01/12/2026 + 90 dias = 01/03/2027 (dezembro 30 dias restantes + jan 31 + fev 28 = 89; +1 = 01/03)
    const vistoria = { dataVistoria: "2026-12-01T15:00:00Z" };
    const resultado = calcularPrazoReclamacao(vistoria, new Date("2026-12-02T12:00:00Z"));

    expect(resultado?.dataLimiteFormatada).toBe("01/03/2027");
    expect(resultado?.expirado).toBe(false);
  });

  it("identifica prazo encerrado quando data atual passa dos 90 dias", () => {
    const vistoria = { dataVistoria: "2026-10-15T13:30:00Z" };
    const agoraDepois = new Date("2027-01-14T12:00:00Z");

    const resultado = calcularPrazoReclamacao(vistoria, agoraDepois);

    expect(resultado?.expirado).toBe(true);
    expect(resultado?.mensagemHome).toBe("Prazo de 90 dias encerrado em 13/01/2027");
  });

  it("usa dataConclusao quando dataVistoria não foi informada", () => {
    // 08/10/2026 + 90 dias = 06/01/2027
    const vistoria = { dataVistoria: null, dataConclusao: "2026-10-08T11:00:00Z" };
    const resultado = calcularPrazoReclamacao(vistoria, new Date("2026-10-10T12:00:00Z"));

    expect(resultado?.dataLimiteFormatada).toBe("06/01/2027");
    expect(resultado?.expirado).toBe(false);
  });

  it("retorna null quando nem dataVistoria nem dataConclusao existem", () => {
    const vistoria = { dataVistoria: null, dataConclusao: null };
    const resultado = calcularPrazoReclamacao(vistoria);

    expect(resultado).toBeNull();
  });
});
