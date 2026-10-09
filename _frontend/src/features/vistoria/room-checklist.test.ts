import { describe, expect, it } from "vitest";
import { CHECKLIST_POR_TIPO, textoChecklist } from "./room-checklist";
import type { TipoAmbiente } from "./types";

const TIPOS: TipoAmbiente[] = ["ENTRADA", "SALA", "COZINHA", "BANHEIRO", "QUARTO", "AREA_SERVICO", "VARANDA",
  "GARAGEM", "AREA_EXTERNA", "ESCRITORIO", "OUTRO"];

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
