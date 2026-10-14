import { describe, expect, it } from "vitest";

import * as prazos from "./prazos";
import { FONTES_LEGAIS, PRAZOS_GERAIS } from "./prazos";

describe("prazos (informação geral, sem cálculo individual)", () => {
  it("não oferece cálculo de data-limite a partir das datas do app", () => {
    expect(Object.keys(prazos)).not.toContain("calcularPrazoReclamacao");
  });

  it("cita fontes primárias oficiais", () => {
    for (const fonte of FONTES_LEGAIS) {
      expect(fonte.url).toMatch(/^https:\/\/www\.planalto\.gov\.br\/ccivil_03\//);
    }
    expect(FONTES_LEGAIS.map((fonte) => fonte.nome)).toEqual([
      "Código de Defesa do Consumidor (Lei 8.078/1990)",
      "Código Civil (Lei 10.406/2002)",
    ]);
  });

  it("explica que a contagem depende da entrega efetiva, que o app não registra", () => {
    const texto = PRAZOS_GERAIS.map((item) => `${item.titulo} ${item.texto}`).join(" ");
    expect(texto).toContain("entrega efetiva");
    expect(PRAZOS_GERAIS.some((item) => /o app não registra/.test(item.texto))).toBe(true);
    expect(texto).not.toMatch(/\d{2}\/\d{2}\/\d{4}/);
    expect(texto).not.toMatch(/\b(assine|não assine)\b/i);
  });
});
