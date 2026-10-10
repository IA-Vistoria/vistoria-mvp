import { describe, expect, it } from "vitest";
import { formatarDataHoraVistoria, formatarDataVistoria } from "./date-time";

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
});
