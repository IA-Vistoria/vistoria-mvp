import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buscarPlaybook, limparCachePlaybook, opcoesDoPlaybook, resolverEntrada, resolverTexto, type Playbook } from "./playbook";

vi.mock("@/lib/api", () => ({ apiFetch: vi.fn() }));
import { apiFetch } from "@/lib/api";

const opcao = (rotulo: string, decisao: "CONCORDO" | "CONTESTO" | "CONTEXTO_ADICIONAL") => ({ rotulo, decisao, contexto: `${rotulo}.` });
const base = { comoConferir: "Confira.", pedido: "Solicitar reparo no ambiente {ambiente}.", porQueImporta: "Importa." };
const pb: Playbook = {
  versao: "pb-1",
  entradas: [
    { ...base, defeito: null, elemento: null, pergunta: "Global?", opcoes: [opcao("Sim", "CONCORDO"), opcao("Parte", "CONTEXTO_ADICIONAL"), opcao("Não", "CONTESTO")] },
    { ...base, defeito: "UMIDADE_MOFO", elemento: null, pergunta: "Umidade{em_elemento}?", opcoes: [opcao("Úmida", "CONCORDO"), opcao("Escura", "CONTEXTO_ADICIONAL"), opcao("Não", "CONTESTO")] },
    { ...base, defeito: "UMIDADE_MOFO", elemento: "BOX_VEDACAO", pergunta: "Box?", opcoes: [opcao("Falha", "CONCORDO"), opcao("Sujeira", "CONTEXTO_ADICIONAL"), opcao("Íntegra", "CONTESTO")] },
  ],
};

describe("resolverEntrada", () => {
  it("prefere a entrada específica, depois a do defeito, depois a global", () => {
    expect(resolverEntrada(pb, "UMIDADE_MOFO", "BOX_VEDACAO")?.pergunta).toBe("Box?");
    expect(resolverEntrada(pb, "UMIDADE_MOFO", "PORTA")?.pergunta).toBe("Umidade{em_elemento}?");
    expect(resolverEntrada(pb, "MANCHA", "PORTA")?.pergunta).toBe("Global?");
    expect(resolverEntrada(pb, null, null)?.pergunta).toBe("Global?");
  });

  it("ignora caixa e espaços e devolve null sem playbook", () => {
    expect(resolverEntrada(pb, " umidade_mofo ", "box_vedacao")?.pergunta).toBe("Box?");
    expect(resolverEntrada(null, "UMIDADE_MOFO", "PORTA")).toBeNull();
  });
});

describe("resolverTexto", () => {
  it("substitui os tokens como o backend", () => {
    expect(resolverTexto("Olhe{em_elemento} no ambiente {ambiente}.", { ambiente: "Sala", elemento: "PAREDES" })).toBe("Olhe nas paredes no ambiente Sala.");
    expect(resolverTexto("Olhe{em_elemento} no ambiente {ambiente}.", { ambiente: "Sala", elemento: "OUTRO" })).toBe("Olhe no ambiente Sala.");
    expect(resolverTexto("Olhe{em_elemento} no ambiente {ambiente}.", { ambiente: null, elemento: null })).toBe("Olhe no ambiente.");
    expect(resolverTexto("Trocar {elemento}.", { ambiente: "Sala", elemento: "JANELA_ESQUADRIA" })).toBe("Trocar janela.");
    expect(resolverTexto("Trocar {elemento}.", { ambiente: "Sala", elemento: "CODIGO_NOVO" })).toBe("Trocar o ponto.");
  });
});

describe("opcoesDoPlaybook", () => {
  it("mantém as 3 do playbook e acrescenta as do aplicativo, sempre no mesmo lugar", () => {
    const opcoes = opcoesDoPlaybook(resolverEntrada(pb, "UMIDADE_MOFO", "PORTA")!);
    expect(opcoes.map((o) => o.label)).toEqual(["Úmida", "Escura", "Não", "Contestar com motivo", "Outra observação", "Não consigo avaliar agora"]);
    expect(opcoes[0]).toMatchObject({ decisao: "CONCORDO", contexto: "Úmida." });
    expect(opcoes[3]).toMatchObject({ decisao: "CONTESTO", requiresContext: true });
    expect(opcoes[4]).toMatchObject({ decisao: "CONTEXTO_ADICIONAL", requiresContext: true });
    expect(opcoes[5]).toMatchObject({ decisao: "CONTEXTO_ADICIONAL", contexto: "Não consigo avaliar agora no local." });
  });
});

describe("buscarPlaybook", () => {
  beforeEach(() => { limparCachePlaybook(); vi.mocked(apiFetch).mockReset(); });
  afterEach(() => limparCachePlaybook());

  it("busca uma vez e reaproveita (várias telas, uma requisição)", async () => {
    vi.mocked(apiFetch).mockResolvedValue(pb);
    const [a, b] = await Promise.all([buscarPlaybook(), buscarPlaybook()]);
    expect(a).toBe(b);
    expect(a?.versao).toBe("pb-1");
    await buscarPlaybook();
    expect(apiFetch).toHaveBeenCalledTimes(1);
    expect(apiFetch).toHaveBeenCalledWith("/catalogo/verificacao");
  });

  it("falha vira null e a próxima chamada tenta de novo", async () => {
    vi.mocked(apiFetch).mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(pb);
    expect(await buscarPlaybook()).toBeNull();
    expect((await buscarPlaybook())?.versao).toBe("pb-1");
  });

  it("resposta malformada vale como indisponível", async () => {
    vi.mocked(apiFetch).mockResolvedValue({ versao: "x" });
    expect(await buscarPlaybook()).toBeNull();
  });
});

describe("preposição contraída por elemento ({em_elemento})", () => {
  it("todo elemento com rótulo tem a forma contraída, sem 'em' solto", async () => {
    const { ROTULOS_ELEMENTO } = await import("./room-checklist");
    for (const codigo of Object.keys(ROTULOS_ELEMENTO)) {
      const frase = resolverTexto("Olhe{em_elemento}.", { elemento: codigo });
      expect(frase).toMatch(/^Olhe (no|na|nos|nas) /);
      expect(frase).not.toMatch(/ em /);
    }
    expect(resolverTexto("Olhe{em_elemento}.", { elemento: "PISO_RODAPE" })).toBe("Olhe no piso e no rodapé.");
    expect(resolverTexto("Olhe{em_elemento}.", { elemento: "OUTRO" })).toBe("Olhe.");
  });
});
