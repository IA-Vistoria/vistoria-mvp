import { describe, expect, it } from "vitest";
import { normalizarTipo, opcoesParaAchado } from "./verification-options";

const FISSURA = [
  ["Confirmo, está assim", "CONCORDO"],
  ["É só marca ou sujeira", "CONTESTO"],
  ["É só na pintura", "CONTEXTO_ADICIONAL"],
  ["Contestar com motivo", "CONTESTO"],
  ["Outra observação", "CONTEXTO_ADICIONAL"],
];
const UMIDADE = ["Está úmida", "Só escurecida", "Não é mancha", "Contestar com motivo", "Outra observação"];
const PADRAO = ["Confirmo", "Contestar", "Mais contexto"];

function rotulos(tipo: string) {
  return opcoesParaAchado({ tipo }).map((opcao) => opcao.label);
}

describe("opcoesParaAchado", () => {
  it.each(["Rachadura", "RACHADURA na parede", "Trinca", "FISSURA_APARENTE"])(
    "oferece as opções de fissura na ordem aprovada para %s",
    (tipo) => {
      expect(opcoesParaAchado({ tipo }).map((opcao) => [opcao.label, opcao.decisao])).toEqual(FISSURA);
    },
  );

  it.each(["Infiltração", "mancha de umidade", "bolor", "Mofo no teto", "UMIDADE_OU_MOFO_APARENTE"])(
    "oferece as opções de umidade para %s",
    (tipo) => {
      expect(rotulos(tipo)).toEqual(UMIDADE);
    },
  );

  it.each(["Pintura descascada", "TIPO_NOVO"])("oferece as opções padrão para %s", (tipo) => {
    expect(rotulos(tipo)).toEqual(PADRAO);
    expect(opcoesParaAchado({ tipo })[0].decisao).toBe("CONCORDO");
  });

  it("mantém umidade antes de fissura quando o tipo cita as duas", () => {
    expect(rotulos("Fissura com infiltração")).toEqual(UMIDADE);
  });

  it("opções de fissura sem texto livre levam contexto pré-definido", () => {
    const predefinidas = opcoesParaAchado({ tipo: "Rachadura" }).filter((opcao) => !opcao.requiresContext);
    expect(predefinidas).toHaveLength(3);
    for (const opcao of predefinidas) expect(opcao.contexto).toMatch(/\S/);
  });
});

describe("normalizarTipo", () => {
  it("remove acentos e diferenças de maiúsculas", () => {
    expect(normalizarTipo("Infiltração em PAREDE")).toBe("infiltracao em parede");
  });
});
