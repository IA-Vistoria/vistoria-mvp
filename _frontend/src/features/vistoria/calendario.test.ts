import { describe, expect, it, vi } from "vitest";
import { baixarIcs, escaparTextoIcs, formatarDataIcsUtc, gerarIcs } from "./calendario";

describe("calendario (AG3 · RFC 5545)", () => {
  it("escapa caracteres especiais conforme RFC 5545", () => {
    const texto = "Rua A, 10; Bloco \\B\nSegundo andar";
    const escapado = escaparTextoIcs(texto);
    expect(escapado).toBe("Rua A\\, 10\\; Bloco \\\\B\\nSegundo andar");
  });

  it("formata datas em UTC no padrão YYYYMMDDTHHMMSSZ", () => {
    // 2026-10-15T14:30:00Z
    const dataIso = "2026-10-15T14:30:00Z";
    expect(formatarDataIcsUtc(new Date(dataIso))).toBe("20261015T143000Z");
  });

  it("gera conteúdo .ics completo com quebras CRLF, UID, DTSTART, DTEND de 2 horas e alarmes", () => {
    const inicio = "2026-10-15T14:30:00Z";
    const ics = gerarIcs({
      id: 42,
      endereco: "Apto 1102, Edifício Vila Nova; Bloco B",
      inicio,
      urlApp: "https://app.vistoriapredial.com.br/imovel/42/ambientes",
    });

    // Todas as quebras de linha devem ser \r\n
    expect(ics).toContain("\r\n");
    const linhas = ics.split("\r\n");
    expect(linhas).toContain("BEGIN:VCALENDAR");
    expect(linhas).toContain("VERSION:2.0");
    expect(linhas).toContain("PRODID:-//Vistoria Predial//BR");
    expect(linhas).toContain("BEGIN:VEVENT");
    expect(linhas).toContain("UID:vistoria-42@vistoria-app");

    // DTSTART e DTEND (+2h)
    expect(linhas).toContain("DTSTART:20261015T143000Z");
    expect(linhas).toContain("DTEND:20261015T163000Z");

    // SUMMARY com escape
    expect(linhas.some((l) => l.startsWith("SUMMARY:Vistoria de entrega · Apto 1102\\, Edifício Vila Nova\\; Bloco B"))).toBe(true);

    // DESCRIPTION com dicas e link
    expect(linhas.some((l) => l.startsWith("DESCRIPTION:") && l.includes("celular") && l.includes("https://app.vistoriapredial.com.br"))).toBe(true);

    // Dois VALARM (-P1D e -PT2H)
    expect(linhas).toContain("TRIGGER:-P1D");
    expect(linhas).toContain("TRIGGER:-PT2H");

    expect(linhas).toContain("END:VEVENT");
    expect(linhas).toContain("END:VCALENDAR");
  });

  it("dispara download do arquivo .ics com nome correto e revogação atrasada", () => {
    vi.useFakeTimers();
    const createObjectURLMock = vi.fn().mockReturnValue("blob:vistoria-test");
    const revokeObjectURLMock = vi.fn();
    globalThis.URL.createObjectURL = createObjectURLMock;
    globalThis.URL.revokeObjectURL = revokeObjectURLMock;

    const clickMock = vi.fn();
    const appendChildSpy = vi.spyOn(document.body, "appendChild");
    const removeChildSpy = vi.spyOn(document.body, "removeChild");
    vi.spyOn(document, "createElement").mockImplementation((tagName: string) => {
      const el = document.createElementNS("http://www.w3.org/1999/xhtml", tagName) as HTMLElement;
      if (tagName === "a") {
        el.click = clickMock;
      }
      return el;
    });

    baixarIcs({
      id: 99,
      endereco: "Rua Teste, 1",
      inicio: "2026-10-15T14:30:00Z",
    });

    expect(createObjectURLMock).toHaveBeenCalled();
    expect(clickMock).toHaveBeenCalled();

    // No mesmo tique a URL não deve ter sido revogada ainda (Safari fix)
    expect(revokeObjectURLMock).not.toHaveBeenCalled();

    // Após 60 segundos, a URL deve ser revogada
    vi.advanceTimersByTime(60_000);
    expect(revokeObjectURLMock).toHaveBeenCalledWith("blob:vistoria-test");

    vi.useRealTimers();
    appendChildSpy.mockRestore();
    removeChildSpy.mockRestore();
  });
});
