import { describe, expect, it } from "vitest";
import { classificarDecisao, normalizarTipo, opcoesParaAchado } from "./verification-options";

const FISSURA = [
  ["Confirmo, está assim", "CONCORDO"],
  ["É só marca ou sujeira", "CONTESTO"],
  ["É só na pintura", "CONTEXTO_ADICIONAL"],
  ["Contestar com motivo", "CONTESTO"],
  ["Outra observação", "CONTEXTO_ADICIONAL"],
  ["Não consigo avaliar agora", "CONTEXTO_ADICIONAL"],
];
const UMIDADE = [
  "Está úmida",
  "Só escurecida",
  "Não é mancha",
  "Contestar com motivo",
  "Outra observação",
  "Não consigo avaliar agora",
];
const PADRAO = ["Confirmo", "Contestar", "Mais contexto", "Não consigo avaliar agora"];

function rotulos(tipo: string) {
  return opcoesParaAchado({ tipo }).map((opcao) => opcao.label);
}

describe("opcoesParaAchado", () => {
  it("não permite que rótulo gerado transforme negação em confirmação", () => {
    const opcoes = opcoesParaAchado({ tipo: "Infiltração", opcoesResposta: [
      { rotulo: "É apenas uma sombra", decisao: "CONCORDO", contexto: "Não existe umidade." },
    ] });
    expect(opcoes.map((o) => o.label)).toEqual(UMIDADE);
    expect(opcoes.find((o) => o.label === "Não é mancha")?.decisao).toBe("CONTESTO");
  });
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
    expect(predefinidas).toHaveLength(4);
    for (const opcao of predefinidas) expect(opcao.contexto).toMatch(/\S/);
  });

  it("utiliza categoriaCodigo quando informado diretamente", () => {
    expect(
      opcoesParaAchado({ tipo: "Outro texto", categoriaCodigo: "UMIDADE_INFILTRACAO" }).map((o) => o.label),
    ).toEqual(UMIDADE);
    expect(
      opcoesParaAchado({ tipo: "Outro texto", categoriaCodigo: "MOFO" }).map((o) => o.label),
    ).toEqual(UMIDADE);
    expect(
      opcoesParaAchado({ tipo: "Outro texto", categoriaCodigo: "FISSURA" }).map((o) => o.label),
    ).toEqual(FISSURA.map((f) => f[0]));
    expect(
      opcoesParaAchado({ tipo: "Outro texto", categoriaCodigo: "TRINCA" }).map((o) => o.label),
    ).toEqual(FISSURA.map((f) => f[0]));
  });

  it("oferece 'Não consigo avaliar agora' com contexto fixo em qualquer tipo", () => {
    for (const tipo of ["Rachadura", "Infiltração", "Outro tipo"]) {
      const opcoes = opcoesParaAchado({ tipo });
      const opcao = opcoes.find((o) => o.label === "Não consigo avaliar agora");
      expect(opcao).toBeDefined();
      expect(opcao?.decisao).toBe("CONTEXTO_ADICIONAL");
      expect(opcao?.contexto).toBe("Não consigo avaliar agora no local.");
      expect(opcao?.requiresContext).toBeFalsy();
    }
  });

  it("ignora opcoesResposta geradas e preserva o catálogo auditável", () => {
    const opcoes = opcoesParaAchado({
      tipo: "Infiltração",
      categoriaCodigo: "UMIDADE_INFILTRACAO",
      opcoesResposta: [
        { rotulo: "Parece mancha antiga e seca", decisao: "CONTEXTO_ADICIONAL", contexto: "Mancha antiga e seca ao toque." },
        { rotulo: "Parede está molhada", decisao: "CONCORDO", contexto: "Parede úmida ao toque." },
      ],
    });

    expect(opcoes.map((o) => o.label)).toEqual(UMIDADE);
    expect(opcoes[0].contexto).toBe("Está úmida ao toque.");
    expect(opcoes[0].decisao).toBe("CONCORDO");
    expect(opcoes[2].decisao).toBe("CONTESTO");
    expect(opcoes[3].requiresContext).toBe(true);
    expect(opcoes[5].contexto).toBe("Não consigo avaliar agora no local.");
  });
});

describe("normalizarTipo", () => {
  it("remove acentos e diferenças de maiúsculas", () => {
    expect(normalizarTipo("Infiltração em PAREDE")).toBe("infiltracao em parede");
  });
});

describe("classificarDecisao", () => {
  it("lê a opção controlada de não avaliação pelo texto exato persistido", () => {
    expect(classificarDecisao("CONTEXTO_ADICIONAL", "Não consigo avaliar agora no local.")).toBe("NAO_AVALIADO");
  });

  it("mantém contexto livre como contexto, sem reinterpretar prosa", () => {
    expect(classificarDecisao("CONTEXTO_ADICIONAL", "Não consigo avaliar agora, volto amanhã")).toBe("CONTEXTO");
    expect(classificarDecisao("CONTEXTO_ADICIONAL", null)).toBe("CONTEXTO");
  });

  it("separa confirmado, contestado e pendente", () => {
    expect(classificarDecisao("CONCORDO", null)).toBe("CONFIRMADO");
    expect(classificarDecisao("CONFIRMADO", null)).toBe("CONFIRMADO");
    expect(classificarDecisao("CORRIGIDO", null)).toBe("CONFIRMADO");
    expect(classificarDecisao("CONTESTO", "não é")).toBe("CONTESTADO");
    expect(classificarDecisao("REJEITADO", null)).toBe("CONTESTADO");
    expect(classificarDecisao(null, null)).toBe("PENDENTE");
  });
});
