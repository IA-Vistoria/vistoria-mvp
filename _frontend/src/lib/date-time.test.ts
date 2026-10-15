import { describe, expect, it } from "vitest";
import {
  diasParaAgendar, formatarDataHoraVistoria, formatarDataVistoria, isoDoHorarioDaVistoria, resumoDoHorarioDaVistoria,
  valorDoCampoDaVistoria,
} from "./date-time";

describe("date-time", () => {
  it("formata data da vistoria no fuso America/Sao_Paulo", () => {
    // 2026-10-15T02:00:00Z -> em America/Sao_Paulo (UTC-3) é 14/10/2026 23:00
    expect(formatarDataVistoria("2026-10-15T02:00:00Z")).toBe("14/10/2026");
    // 2026-10-15T15:00:00Z -> 15/10/2026
    expect(formatarDataVistoria("2026-10-15T15:00:00Z")).toBe("15/10/2026");
  });

  it("formata data e hora da vistoria no fuso America/Sao_Paulo", () => {
    // 2026-10-15T14:30:00Z -> em America/Sao_Paulo (UTC-3) é 15/10/2026 11:30
    const formatado = formatarDataHoraVistoria("2026-10-15T14:30:00Z");
    expect(formatado).toMatch(/15\/10\/2026.*11:30/);
  });

  it("converte data local para ISO em UTC ao salvar", () => {
    const valorInput = "2026-10-15T11:30";
    const dataIso = new Date(valorInput).toISOString();
    expect(dataIso).toContain("2026-10-15T");
    expect(dataIso.endsWith("Z")).toBe(true);
  });

  describe("horário da vistoria sempre no fuso de São Paulo (independe do fuso do aparelho)", () => {
    it("campo 10:30 vira 13:30Z, como o app exibe depois", () => {
      expect(isoDoHorarioDaVistoria("2026-10-15T10:30")).toBe("2026-10-15T13:30:00.000Z");
      expect(isoDoHorarioDaVistoria("")).toBeNull();
      expect(isoDoHorarioDaVistoria("lixo")).toBeNull();
    });

    it("volta do ISO (com ou sem offset) para o valor do campo", () => {
      expect(valorDoCampoDaVistoria("2026-10-15T13:30:00Z")).toBe("2026-10-15T10:30");
      expect(valorDoCampoDaVistoria("2026-10-15T13:30:00")).toBe("2026-10-15T10:30");
      expect(valorDoCampoDaVistoria(null)).toBe("");
    });

    it("ida e volta preservam o horário digitado", () => {
      for (const valor of ["2026-01-01T00:00", "2026-10-15T23:59", "2027-02-28T08:15"]) {
        expect(valorDoCampoDaVistoria(isoDoHorarioDaVistoria(valor))).toBe(valor);
      }
    });

    it("resume em português para a pessoa conferir", () => {
      expect(resumoDoHorarioDaVistoria("2026-10-16T10:30")).toBe("Sex, 16 de out · 10:30");
    });

    it("lista os próximos dias a partir de hoje em São Paulo, com Hoje e Amanhã", () => {
      // 02:00Z de 16/10 ainda é 15/10 (23:00) em São Paulo
      const dias = diasParaAgendar(new Date("2026-10-16T02:00:00Z"), 3);
      expect(dias.map((d) => d.data)).toEqual(["2026-10-15", "2026-10-16", "2026-10-17"]);
      expect(dias.map((d) => d.rotulo)).toEqual(["Hoje", "Amanhã", "Sáb"]);
      expect(dias[2]).toMatchObject({ dia: "17", mes: "out" });
    });
  });
});
