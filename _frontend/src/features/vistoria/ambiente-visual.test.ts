import { describe, expect, it } from "vitest";
import { tomDoAmbiente } from "./ambiente-visual";

describe("tomDoAmbiente", () => {
  it.each([
    ["Sala", "sala"], ["Sala de estar", "sala"], ["SALA DE JANTAR", "sala"],
    ["Cozinha", "cozinha"], ["Cozinha americana", "cozinha"],
    ["Banheiro", "banheiro"], ["Banheiro social", "banheiro"], ["Lavabo", "banheiro"],
    ["Quarto", "quarto"], ["Quarto 2", "quarto"], ["Suíte", "quarto"], ["suite master", "quarto"], ["Dormitório", "quarto"],
    ["Área de serviço", "area"], ["Lavanderia", "area"], ["Varanda", "area"], ["Sacada", "area"], ["area gourmet", "area"],
  ])("%s → %s", (nome, tom) => {
    expect(tomDoAmbiente(nome)).toBe(tom);
  });

  it("nomes desconhecidos ou vazios ficam neutros", () => {
    expect(tomDoAmbiente("Escritório")).toBe("neutro");
    expect(tomDoAmbiente("Corredor")).toBe("neutro");
    expect(tomDoAmbiente("")).toBe("neutro");
    expect(tomDoAmbiente(null)).toBe("neutro");
  });

  it("não confunde 'banheiro da suíte' com quarto: o primeiro termo reconhecido vence", () => {
    expect(tomDoAmbiente("Banheiro da suíte")).toBe("banheiro");
  });
});
