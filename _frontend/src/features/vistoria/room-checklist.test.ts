import { describe, expect, it } from "vitest";
import {
  CHECKLIST_POR_TIPO,
  rotuloElemento,
  textoChecklist,
  textoFaltaFotografar,
} from "./room-checklist";
import type { TipoAmbiente } from "./types";

const TIPOS: TipoAmbiente[] = [
  "ENTRADA",
  "SALA",
  "COZINHA",
  "BANHEIRO",
  "QUARTO",
  "AREA_SERVICO",
  "VARANDA",
  "GARAGEM",
  "AREA_EXTERNA",
  "ESCRITORIO",
  "OUTRO",
];

describe("checklist por ambiente", () => {
  it.each(TIPOS)("tem itens para %s", (tipo) => {
    expect(CHECKLIST_POR_TIPO[tipo].length).toBeGreaterThan(2);
  });

  it("lista os itens do banheiro em português corrido", () => {
    expect(textoChecklist("BANHEIRO")).toBe(
      "box e vedação, ralo e caimento do piso, rejunte e revestimento, louças e metais, bancada e cuba, teto e porta",
    );
  });
});

describe("rótulos e textoFaltaFotografar", () => {
  it("converte código do elemento em rótulo em português legível", () => {
    expect(rotuloElemento("BOX_VEDACAO")).toBe("box e vedação");
    expect(rotuloElemento("RALO_CAIMENTO")).toBe("ralo e caimento do piso");
    expect(rotuloElemento("PISO_RODAPE")).toBe("piso e rodapé");
    expect(rotuloElemento("CODIGO_DESCONHECIDO")).toBe("codigo desconhecido");
  });

  it("não mostra texto de pendência quando não há itens", () => {
    expect(textoFaltaFotografar([])).toBeNull();
  });

  it("formata texto 'Falta fotografar' para um único elemento pendente", () => {
    expect(textoFaltaFotografar(["RALO_CAIMENTO"])).toBe("Falta fotografar: ralo e caimento do piso.");
  });

  it("formata texto 'Falta fotografar' com múltiplos elementos em português corrido", () => {
    expect(textoFaltaFotografar(["RALO_CAIMENTO", "PORTA"])).toBe(
      "Falta fotografar: ralo e caimento do piso e porta.",
    );
    expect(textoFaltaFotografar(["BOX_VEDACAO", "RALO_CAIMENTO", "PORTA"])).toBe(
      "Falta fotografar: box e vedação, ralo e caimento do piso e porta.",
    );
  });
});
