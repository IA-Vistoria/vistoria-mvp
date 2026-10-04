import { describe, expect, it } from "vitest";
import { buildRoomPlan } from "./room-plan";

describe("buildRoomPlan", () => {
  it("gera sala, cozinha, quartos, banheiros e hall mesmo sem extras", () => {
    const plan = buildRoomPlan({
      quartos: 1,
      banheiros: 1,
      suite: false,
      areaServico: false,
      sacada: false,
      vaga: false,
    });

    expect(plan.map((a) => a.nome)).toEqual(["Sala", "Cozinha", "Quarto", "Banheiro", "Hall de entrada"]);
  });

  it("numera quartos e banheiros quando há mais de um", () => {
    const plan = buildRoomPlan({
      quartos: 2,
      banheiros: 2,
      suite: false,
      areaServico: false,
      sacada: false,
      vaga: false,
    });

    expect(plan.map((a) => a.nome)).toEqual([
      "Sala",
      "Cozinha",
      "Quarto 1",
      "Quarto 2",
      "Banheiro 1",
      "Banheiro 2",
      "Hall de entrada",
    ]);
  });

  it("inclui os extras marcados, com o tipo de ambiente correto", () => {
    const plan = buildRoomPlan({
      quartos: 1,
      banheiros: 1,
      suite: true,
      areaServico: true,
      sacada: true,
      vaga: true,
    });

    expect(plan).toContainEqual({ tipo: "QUARTO", nome: "Suíte" });
    expect(plan).toContainEqual({ tipo: "AREA_SERVICO", nome: "Área de serviço" });
    expect(plan).toContainEqual({ tipo: "VARANDA", nome: "Sacada" });
    expect(plan).toContainEqual({ tipo: "GARAGEM", nome: "Garagem" });
  });
});
