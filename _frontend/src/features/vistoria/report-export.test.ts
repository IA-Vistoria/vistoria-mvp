import { afterEach, describe, expect, it, vi } from "vitest";

import { baixarArquivo, copiarTexto, montarMensagemEnvio } from "./report-export";
import type { VistoriaResponse } from "./types";

function vistoria(): VistoriaResponse {
  const apontamento = (id: string, indiceAchado: number, decisao: string) => ({
    id, ambienteId: 5, ambienteNome: "Sala", elemento: "PAREDES", defeito: "UMIDADE", titulo: `Item ${id}`,
    gravidade: "MEDIA" as const, confianca: "ALTA" as const, representante: { imagemId: 8, indiceAchado },
    membros: [{ imagemId: 8, indiceAchado }], fotos: [8], respondido: true, decisao,
  });
  return {
    id: 10, version: 3, clienteId: 1, status: "RELATORIO_DISPONIVEL", endereco: "Rua das Flores, 100", tipoImovel: "APARTAMENTO",
    ambientes: [{ id: 5, tipo: "SALA", nome: "Sala", ordem: 0 }], dataCriacao: "2026-10-08T10:00:00", dataConclusao: "2026-10-08T11:00:00",
    imagens: [], analiseIa: null, relatorioCodigoVerificacao: "ABCD1234",
    apontamentos: [
      apontamento("a-1", 0, "CONCORDO"), apontamento("a-2", 1, "CONCORDO"),
      apontamento("a-3", 2, "CONTESTO"), apontamento("a-4", 3, "CONTEXTO_ADICIONAL"),
    ],
    manifestacoes: [
      { imagemId: 8, indiceAchado: 3, decisao: "CONTEXTO_ADICIONAL", contexto: "Não consigo avaliar agora no local.", tipoCorrigido: null, revisadoEm: "2026-10-08T10:06:00" },
    ],
  };
}

function semPedidos(): VistoriaResponse {
  const base = vistoria();
  return { ...base, apontamentos: [], manifestacoes: [] };
}

describe("montarMensagemEnvio — resultado e datas (U03)", () => {
  it("zero pedidos registra o relatório sem pedir correção dos 0 pontos", () => {
    const texto = montarMensagemEnvio(semPedidos());
    expect(texto).toContain("Encaminho o relatório para registro e conhecimento.");
    expect(texto).not.toMatch(/correção|0 pontos|O que pedir/);
    expect(texto).toContain("Código de verificação: ABCD1234.");
  });

  it("um pedido usa o singular", () => {
    const base = vistoria();
    const um = { ...base, apontamentos: base.apontamentos!.slice(0, 1), manifestacoes: [] };
    expect(montarMensagemEnvio(um)).toContain("Peço a verificação e a correção do ponto listado");
  });

  it("data da vistoria vem do agendamento, com rótulo próprio", () => {
    const comData = { ...semPedidos(), dataVistoria: "2026-10-05T13:00:00Z" };
    expect(montarMensagemEnvio(comData)).toContain("vistoria realizada em 05/10/2026");
  });

  it("sem data da vistoria, a formalização não vira data da visita", () => {
    const texto = montarMensagemEnvio(semPedidos());
    expect(texto).not.toMatch(/feita em|vistoria realizada em/);
    expect(texto).toContain("relatório formalizado em 08/10/2026");
  });

  it("sem nenhuma data conhecida não inventa data", () => {
    const sem = { ...semPedidos(), dataConclusao: null, status: "REVISAO_PENDENTE" as const };
    expect(montarMensagemEnvio(sem)).not.toMatch(/\d{2}\/\d{2}\/\d{4}/);
  });
});

describe("montarMensagemEnvio", () => {
  it("pede só os pontos confirmados e explica o que ficou fora, sem destinatário inventado", () => {
    const texto = montarMensagemEnvio(vistoria());
    expect(texto).toContain("Peço a verificação e a correção dos 2 pontos listados");
    expect(texto).toContain("1 apontamento contestado por mim ficou fora do pedido.");
    expect(texto).toContain("1 apontamento que ainda não avaliei ficou fora do pedido.");
    expect(texto).toContain("Código de verificação: ABCD1234.");
    expect(texto).not.toMatch(/assinatura|Prezad|@/);
  });
});

describe("copiarTexto", () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, "clipboard");
  });

  it("indisponível quando a API de cópia não existe", async () => {
    expect(await copiarTexto("x")).toBe("indisponivel");
  });

  it("negado quando o navegador recusa", async () => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: vi.fn().mockRejectedValue(new Error("negado")) } });
    expect(await copiarTexto("x")).toBe("negado");
  });

  it("copiado só quando a escrita conclui", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    expect(await copiarTexto("mensagem")).toBe("copiado");
    expect(writeText).toHaveBeenCalledWith("mensagem");
  });
});

describe("baixarArquivo", () => {
  it("não revoga a URL no mesmo tique e registra para limpeza posterior", () => {
    const createObjectURL = vi.fn(() => "blob:pdf");
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, "createObjectURL", { configurable: true, writable: true, value: createObjectURL });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, writable: true, value: revokeObjectURL });
    const urls = new Set<string>();
    const agendar = vi.fn();

    baixarArquivo(new Blob(["pdf"]), "vistoria-10.pdf", urls, agendar);

    expect(revokeObjectURL).not.toHaveBeenCalled();
    expect(urls.has("blob:pdf")).toBe(true);
    const [limpar] = agendar.mock.calls[0];
    limpar();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:pdf");
    expect(urls.has("blob:pdf")).toBe(false);
  });
});
