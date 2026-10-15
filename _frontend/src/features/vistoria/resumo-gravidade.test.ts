import { describe, expect, it } from "vitest";
import { contarPorGravidade, fraseResumoRelatorio } from "./resumo-gravidade";
import type { GravidadeAchado } from "./types";

const g = (...lista: GravidadeAchado[]) => lista.map((gravidade) => ({ gravidade }));

describe("contarPorGravidade", () => {
  it("agrupa CRITICA e ALTA em atenção, MEDIA em checar e BAIXA em leve", () => {
    expect(contarPorGravidade(g("CRITICA", "ALTA", "MEDIA", "MEDIA", "BAIXA"))).toEqual({
      atencao: 2, checar: 2, leve: 1, total: 5,
    });
  });

  it("devolve zeros para lista vazia", () => {
    expect(contarPorGravidade([])).toEqual({ atencao: 0, checar: 0, leve: 0, total: 0 });
  });
});

describe("fraseResumoRelatorio", () => {
  it("sem apontamentos não afirma que o imóvel está sem problemas", () => {
    const frase = fraseResumoRelatorio(g());
    expect(frase).toBe("A IA não registrou apontamentos nas fotos enviadas.");
    expect(frase).not.toMatch(/sem problemas/i);
  });

  it("um apontamento usa o singular", () => {
    expect(fraseResumoRelatorio(g("ALTA"))).toBe("O único apontamento pede atenção.");
    expect(fraseResumoRelatorio(g("MEDIA"))).toBe("O único apontamento é para checar.");
    expect(fraseResumoRelatorio(g("BAIXA"))).toBe("O único apontamento é leve.");
  });

  it("uma só gravidade em vários apontamentos", () => {
    expect(fraseResumoRelatorio(g("MEDIA", "MEDIA", "MEDIA"))).toBe("Os 3 apontamentos são para checar.");
    expect(fraseResumoRelatorio(g("CRITICA", "ALTA"))).toBe("Os 2 apontamentos pedem atenção.");
    expect(fraseResumoRelatorio(g("BAIXA", "BAIXA"))).toBe("Os 2 apontamentos são leves.");
  });

  it("gravidades mistas com concordância e zeros omitidos", () => {
    expect(fraseResumoRelatorio(g("ALTA", "MEDIA", "MEDIA", "BAIXA"))).toBe(
      "Dos 4 apontamentos, 1 pede atenção, 2 são para checar e 1 é leve.",
    );
    expect(fraseResumoRelatorio(g("ALTA", "ALTA", "BAIXA"))).toBe(
      "Dos 3 apontamentos, 2 pedem atenção e 1 é leve.",
    );
    expect(fraseResumoRelatorio(g("MEDIA", "BAIXA", "BAIXA"))).toBe(
      "Dos 3 apontamentos, 1 é para checar e 2 são leves.",
    );
  });
});
