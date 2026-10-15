import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api";
import { ChecklistScreen } from "./ChecklistScreen";
import { buscarCapacidadesCaptura, buscarVistoria, concluirRelatorio, enviarComplemento, reabrirParaNovasFotos } from "./vistoria-service";
import type { VistoriaResponse } from "./types";

const push = vi.fn();
const router = { push, replace: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("./vistoria-service", () => ({
  buscarVistoria: vi.fn(),
  reabrirParaNovasFotos: vi.fn(),
  concluirRelatorio: vi.fn(),
  buscarCapacidadesCaptura: vi.fn(async () => ({ complementoFotografico: false })),
  enviarComplemento: vi.fn(),
  buscarComplementoPorSolicitacao: vi.fn(async () => null),
  buscarEvidenciaUrl: vi.fn(async () => "blob:original"),
}));

function vistoria(): VistoriaResponse {
  return {
    id: 10, version: 2, clienteId: 1, status: "REVISAO_PENDENTE", endereco: "Apto 704", tipoImovel: "APARTAMENTO",
    ambientes: [{ id: 5, tipo: "SALA", nome: "Sala", ordem: 0 }], dataCriacao: "2026-10-08T10:00:00", dataConclusao: null,
    imagens: [{ id: 8, ambienteId: 5, ambienteNome: "Sala", categoria: "VISAO_GERAL", protocoloItem: null, dataUpload: "2026-10-08T10:01:00", conteudoUrl: "/imagem/8", statusAnalise: "CONCLUIDA" }],
    analiseIa: {
      version: 1, execucao: null, resultadoGeral: "APROVADO_COM_RESSALVAS", motivoResultadoGeral: null,
      imagens: [{ imagemId: 8, storagePath: null, identificadorAnalise: null, ambiente: { id: 5, nome: "Sala", categoria: "VISAO_GERAL" }, resumoGeral: null, limitacoes: [], orientacaoNovaCaptura: null, qualidade: null, achados: [{ indice: 0, criterio: null, area: "Mancha de umidade", tipo: "UMIDADE", descricao: "Parede da janela", evidencia: "visível", impacto: null, gravidade: "MEDIA", gravidadeNormalizada: "MEDIA", confianca: "ALTA", confiancaNormalizada: "ALTA", recomendacao: "Conferir", localizacao: "Parede da janela", mensagemGuiada: null, areaMarcada: null }] }],
      ambientes: [{ id: 5, nome: "Sala", resultado: "APROVADO_COM_RESSALVAS", motivoResultado: null }],
    },
    manifestacoes: [],
  };
}

function vistoriaParcial(): VistoriaResponse {
  const result = vistoria();
  result.analiseIa!.imagens[0].achados.push({
    ...result.analiseIa!.imagens[0].achados[0], indice: 1, area: "Fissura", descricao: "Canto da sala",
  });
  result.manifestacoes = [{
    imagemId: 8, indiceAchado: 0, decisao: "CONCORDO", contexto: null,
    tipoCorrigido: null, revisadoEm: "2026-10-08T10:05:00",
  }];
  return result;
}

function imagemAnalisada(imagemId: number, nivel: "SUFICIENTE" | "INSUFICIENTE" | null) {
  return {
    imagemId, storagePath: null, identificadorAnalise: null, ambiente: null, resumoGeral: null,
    limitacoes: [], orientacaoNovaCaptura: null,
    qualidade: nivel ? { utilizavel: nivel === "SUFICIENTE", nivel, problemas: [] } : null,
    achados: [],
  };
}

function vistoriaComQuarto(nivel: "SUFICIENTE" | "INSUFICIENTE" | null): VistoriaResponse {
  const result = vistoria();
  result.ambientes.push({ id: 6, tipo: "QUARTO", nome: "Quarto", ordem: 1 });
  result.imagens.push({
    id: 9, ambienteId: 6, ambienteNome: "Quarto", categoria: "VISAO_GERAL", protocoloItem: null,
    dataUpload: "2026-10-08T10:02:00", conteudoUrl: "/imagem/9", statusAnalise: "CONCLUIDA",
  });
  result.analiseIa!.imagens.push(imagemAnalisada(9, nivel));
  return result;
}

describe("ChecklistScreen — evidências por ambiente", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("ambiente com fotos insuficientes não aparece como sem apontamentos", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComQuarto("INSUFICIENTE"));
    render(<ChecklistScreen vistoriaId={10} />);
    expect(await screen.findByText("Fotos insuficientes para avaliar")).toBeDefined();
    expect(screen.queryByText("Sem apontamentos nesta área")).toBeNull();
    expect(screen.queryByText("Tudo certo")).toBeNull();
  });

  it("ambiente sem qualidade informada não recebe selo positivo", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComQuarto(null));
    render(<ChecklistScreen vistoriaId={10} />);
    expect(await screen.findByText("Qualidade das fotos não informada")).toBeDefined();
    expect(screen.queryByText("Sem apontamentos nesta área")).toBeNull();
  });

  it("resumo aponta lacunas de ambientes sem foto em vez de Tudo certo", async () => {
    const result = vistoria();
    result.analiseIa!.imagens[0].achados = [];
    result.analiseIa!.imagens[0].qualidade = { utilizavel: true, nivel: "SUFICIENTE", problemas: [] };
    result.ambientes.push({ id: 6, tipo: "COZINHA", nome: "Cozinha", ordem: 1 });
    vi.mocked(buscarVistoria).mockResolvedValue(result);
    render(<ChecklistScreen vistoriaId={10} />);
    expect(await screen.findByText("1 ambiente com lacuna")).toBeDefined();
    expect(screen.queryByText("Tudo certo")).toBeNull();
  });
});

describe("ChecklistScreen — fechamento consciente (T09)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function respondida(decisao: "CONCORDO" | "CONTEXTO_ADICIONAL", contexto: string | null = null): VistoriaResponse {
    const result = vistoria();
    result.analiseIa!.imagens[0].qualidade = { utilizavel: true, nivel: "SUFICIENTE", problemas: [] };
    result.manifestacoes = [{ imagemId: 8, indiceAchado: 0, decisao, contexto, tipoCorrigido: null, revisadoEm: "2026-10-08T10:05:00" }];
    return result;
  }

  it("não avaliação controlada aparece como Não avaliado, nunca como confirmada", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(respondida("CONTEXTO_ADICIONAL", "Não consigo avaliar agora no local."));
    render(<ChecklistScreen vistoriaId={10} />);
    expect(await screen.findByText("Não avaliado")).toBeDefined();
    expect(screen.queryByText("Registrado")).toBeNull();
    expect(screen.queryByText("Contexto adicional")).toBeNull();
  });

  it("cômodo sem foto impede o hero de Tudo conferido", async () => {
    const result = respondida("CONCORDO");
    result.ambientes.push({ id: 6, tipo: "COZINHA", nome: "Cozinha", ordem: 1 });
    vi.mocked(buscarVistoria).mockResolvedValue(result);
    render(<ChecklistScreen vistoriaId={10} />);
    expect(await screen.findByText("Respostas registradas")).toBeDefined();
    expect(screen.queryByText("Tudo conferido")).toBeNull();
    expect(screen.getByRole("img", { name: "Respostas registradas, com lacunas na vistoria" })).toBeDefined();
  });

  it("finalizar abre o resumo e cancelar não formaliza", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(respondida("CONCORDO"));
    const user = userEvent.setup();
    render(<ChecklistScreen vistoriaId={10} />);
    await user.click(await screen.findByRole("button", { name: "Finalizar vistoria" }));
    const dialog = screen.getByRole("dialog", { name: "Revisar antes de finalizar" });
    expect(dialog.textContent).toContain("Depois de finalizar, o relatório não pode ser alterado.");
    await user.click(within(dialog).getByRole("button", { name: "Voltar ao checklist" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(concluirRelatorio).not.toHaveBeenCalled();
  });

  it("vistoria parcial lista lacunas e exige confirmação explícita", async () => {
    const result = respondida("CONTEXTO_ADICIONAL", "Não consigo avaliar agora no local.");
    result.ambientes.push({ id: 6, tipo: "COZINHA", nome: "Cozinha", ordem: 1 });
    vi.mocked(buscarVistoria).mockResolvedValue(result);
    vi.mocked(concluirRelatorio).mockResolvedValue({ ...result, status: "RELATORIO_DISPONIVEL" });
    const user = userEvent.setup();
    render(<ChecklistScreen vistoriaId={10} />);
    await user.click(await screen.findByRole("button", { name: "Finalizar vistoria" }));
    const dialog = screen.getByRole("dialog", { name: "Revisar antes de finalizar" });
    expect(dialog.textContent).toContain("1 de 2 ambientes com fotos aproveitáveis");
    expect(dialog.textContent).toContain("Cozinha sem fotos");
    expect(dialog.textContent).toContain("1 apontamento não avaliado");
    const confirmar = within(dialog).getByRole("button", { name: "Gerar relatório parcial" });
    expect(confirmar).toHaveProperty("disabled", true);
    await user.click(within(dialog).getByRole("checkbox", { name: /Entendo que o relatório ficará parcial/ }));
    await user.click(confirmar);
    await waitFor(() => expect(concluirRelatorio).toHaveBeenCalledWith(10));
    expect(push).toHaveBeenCalledWith("/imovel/10/relatorio");
  });

  it("vistoria completa confirma sem marcar parcialidade", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(respondida("CONCORDO"));
    vi.mocked(concluirRelatorio).mockResolvedValue({ ...respondida("CONCORDO"), status: "RELATORIO_DISPONIVEL" });
    const user = userEvent.setup();
    render(<ChecklistScreen vistoriaId={10} />);
    await user.click(await screen.findByRole("button", { name: "Finalizar vistoria" }));
    const dialog = screen.getByRole("dialog", { name: "Revisar antes de finalizar" });
    expect(dialog.textContent).toContain("1 de 1 ambiente com fotos aproveitáveis");
    expect(within(dialog).queryByRole("checkbox")).toBeNull();
    await user.click(within(dialog).getByRole("button", { name: "Finalizar vistoria" }));
    await waitFor(() => expect(concluirRelatorio).toHaveBeenCalledWith(10));
  });
});

describe("ChecklistScreen", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria());
  });

  it("apresenta o checklist no painel visual v1", async () => {
    render(<ChecklistScreen vistoriaId={10} />);
    expect(await screen.findByRole("heading", { name: "Checklist da vistoria" })).toBeDefined();
    expect(screen.getByText("1 ponto para conferir")).toBeDefined();
    expect(screen.getByText(/Mancha de umidade/)).toBeDefined();
  });

  it("mostra progresso parcial por manifestação e mantém a verificação acessível", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaParcial());
    const user = userEvent.setup();
    render(<ChecklistScreen vistoriaId={10} />);
    expect(await screen.findByText("1 de 2 respostas registradas")).toBeDefined();
    expect(screen.getByText("Registrado")).toBeDefined();
    expect(screen.getByText("Pendente")).toBeDefined();
    await user.click(screen.getByRole("button", { name: "Continuar verificação guiada" }));
    expect(push).toHaveBeenCalledWith("/imovel/10/verificacao");
    expect(concluirRelatorio).not.toHaveBeenCalled();
  });

  it("oferece rever cada resposta registrada pelo ID do apontamento", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaParcial());
    render(<ChecklistScreen vistoriaId={10} />);
    const rever = await screen.findByRole("link", { name: "Rever resposta: Mancha de umidade · UMIDADE" });
    expect(rever.getAttribute("href")).toBe("/imovel/10/verificacao?apontamento=a-8-0");
    expect(screen.getByRole("link", { name: "Responder: Fissura · UMIDADE" }).getAttribute("href"))
      .toBe("/imovel/10/verificacao?apontamento=a-8-1");
  });

  it("relatório formalizado não oferece rever respostas", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue({ ...vistoriaParcial(), status: "RELATORIO_DISPONIVEL" });
    render(<ChecklistScreen vistoriaId={10} />);
    await screen.findByRole("heading", { name: "Checklist da vistoria" });
    expect(screen.queryByRole("link", { name: /Rever resposta|Responder/ })).toBeNull();
  });

  it("mostra Respostas registradas e formaliza pelo contrato atual após a revisão final", async () => {
    const result = vistoriaParcial();
    result.manifestacoes.push({
      imagemId: 8, indiceAchado: 1, decisao: "CONTESTO", contexto: "Não é fissura",
      tipoCorrigido: null, revisadoEm: "2026-10-08T10:06:00",
    });
    vi.mocked(buscarVistoria).mockResolvedValue(result);
    vi.mocked(concluirRelatorio).mockResolvedValue({ ...result, status: "RELATORIO_DISPONIVEL" });
    const user = userEvent.setup();
    render(<ChecklistScreen vistoriaId={10} />);
    expect(await screen.findByText("Respostas registradas")).toBeDefined();
    expect(screen.getByText("2 de 2 respostas registradas")).toBeDefined();
    expect(screen.getByText("Contestado")).toBeDefined();
    await user.click(screen.getByRole("button", { name: "Finalizar vistoria" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Finalizar vistoria" }));
    expect(concluirRelatorio).toHaveBeenCalledWith(10);
    expect(push).toHaveBeenCalledWith("/imovel/10/relatorio");
  });

  it("mantém Respostas registradas e permite nova tentativa se a formalização falhar", async () => {
    const result = vistoria();
    result.manifestacoes = [{ imagemId: 8, indiceAchado: 0, decisao: "CONTEXTO_ADICIONAL",
      contexto: "Histórico de pintura", tipoCorrigido: null, revisadoEm: "2026-10-08T10:05:00" }];
    vi.mocked(buscarVistoria).mockResolvedValue(result);
    vi.mocked(concluirRelatorio).mockRejectedValueOnce(new Error("indisponível")).mockResolvedValueOnce({ ...result, status: "RELATORIO_DISPONIVEL" });
    const user = userEvent.setup();
    render(<ChecklistScreen vistoriaId={10} />);
    await screen.findByText("Respostas registradas");
    expect(screen.getByText("Contexto adicional")).toBeDefined();
    await user.click(screen.getByRole("button", { name: "Finalizar vistoria" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Finalizar vistoria" }));
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", expect.stringContaining("formalizar"));
    expect(push).not.toHaveBeenCalledWith("/imovel/10/relatorio");
    await user.click(screen.getByRole("button", { name: "Finalizar vistoria" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Finalizar vistoria" }));
    expect(push).toHaveBeenCalledWith("/imovel/10/relatorio");
  });

  it("não exibe botão de fotografar pendentes quando o relatório já está formalizado", async () => {
    const result = vistoria();
    result.status = "RELATORIO_DISPONIVEL";
    result.ambientes.push({ id: 6, tipo: "QUARTO", nome: "Quarto Principal", ordem: 1 });
    vi.mocked(buscarVistoria).mockResolvedValue(result);

    render(<ChecklistScreen vistoriaId={10} />);
    expect(await screen.findByText(/Quarto Principal ficou sem foto/i)).toBeDefined();
    expect(screen.getByText("Este relatório já foi formalizado. Para fotografar os ambientes que faltaram, crie uma nova vistoria.")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Fotografar ambientes pendentes" })).toBeNull();
  });

  it("conta apontamentos consolidados e exibe limpeza final pendente sem selo de gravidade", async () => {
    const result = vistoria();
    result.ambientes.push({ id: 6, tipo: "QUARTO", nome: "Quarto", ordem: 1 });
    result.imagens.push({
      id: 9,
      ambienteId: 6,
      ambienteNome: "Quarto",
      categoria: "VISAO_GERAL",
      protocoloItem: null,
      dataUpload: "2026-10-08T10:02:00",
      conteudoUrl: "/imagem/9",
      statusAnalise: "CONCLUIDA",
    });
    result.analiseIa!.imagens.push(imagemAnalisada(9, "SUFICIENTE"));
    result.apontamentos = [
      {
        id: "a-8-0",
        ambienteId: 5,
        ambienteNome: "Sala",
        elemento: "PORTA",
        defeito: "DANO_SUPERFICIAL",
        titulo: "Porta · dano superficial",
        gravidade: "MEDIA",
        confianca: "ALTA",
        representante: { imagemId: 8, indiceAchado: 0 },
        membros: [
          { imagemId: 8, indiceAchado: 0 },
          { imagemId: 8, indiceAchado: 1 },
          { imagemId: 8, indiceAchado: 2 },
          { imagemId: 8, indiceAchado: 3 },
        ],
        fotos: [8],
        respondido: false,
        decisao: null,
      },
    ];
    result.limpezaPendente = [
      {
        ambienteId: 5,
        ambienteNome: "Sala",
        elementos: ["PISO_RODAPE", "PORTA"],
        membros: [{ imagemId: 8, indiceAchado: 4 }],
      },
    ];
    vi.mocked(buscarVistoria).mockResolvedValue(result);

    render(<ChecklistScreen vistoriaId={10} />);
    expect(await screen.findByRole("heading", { name: "Checklist da vistoria" })).toBeDefined();
    expect(screen.getByText("1 ponto para conferir")).toBeDefined();
    expect(screen.getByText("0 de 1 respostas registradas")).toBeDefined();
    expect(screen.getByText("Limpeza final pendente: piso e rodapé, porta")).toBeDefined();
    // Quarto sem apontamentos exibe selo fixo "Sem apontamentos" (não "Leve")
    expect(screen.getByText("Sem apontamentos nesta área")).toBeDefined();
    expect(screen.getByText("Sem apontamentos")).toBeDefined();
  });

  it("rascunho aberto no checklist volta aos ambientes", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue({ ...vistoria(), status: "EM_RASCUNHO" });
    render(<ChecklistScreen vistoriaId={10} />);
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith("/imovel/10/ambientes"));
  });

  it("falha de leitura 403 não oferece tentar de novo", async () => {
    vi.mocked(buscarVistoria).mockRejectedValue(new ApiError({ type: "about:blank", title: "x", status: 403, detail: "negado" }));
    render(<ChecklistScreen vistoriaId={10} />);
    expect(await screen.findByText("Sem acesso")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Tentar novamente" })).toBeNull();
    expect(screen.getByRole("link", { name: "Voltar ao início" })).toBeDefined();
  });
});

const HASH = "a".repeat(64);

function vistoriaComReferencias(): VistoriaResponse {
  const result = vistoriaParcial();
  const [primeiro, segundo] = result.apontamentos ?? [];
  void primeiro; void segundo;
  result.apontamentos = [
    {
      id: "a-8-0", ambienteId: 5, ambienteNome: "Sala", elemento: "PAREDES", defeito: "UMIDADE_MOFO", titulo: "Paredes · umidade ou mofo",
      gravidade: "MEDIA", confianca: "ALTA", representante: { imagemId: 8, indiceAchado: 0 }, membros: [{ imagemId: 8, indiceAchado: 0 }],
      fotos: [8], respondido: true, decisao: "CONCORDO", referenciaComplemento: { imagemId: 8, indiceAchado: 0, analiseHash: HASH },
    },
    {
      id: "a-8-1", ambienteId: 5, ambienteNome: "Sala", elemento: "PAREDES", defeito: "TRINCA_FISSURA", titulo: "Paredes · trinca ou fissura",
      gravidade: "MEDIA", confianca: "ALTA", representante: { imagemId: 8, indiceAchado: 1 }, membros: [{ imagemId: 8, indiceAchado: 1 }],
      fotos: [8], respondido: false, decisao: null, referenciaComplemento: { imagemId: 8, indiceAchado: 1, analiseHash: HASH },
    },
  ];
  return result;
}

describe("ChecklistScreen — esclarecimento por foto", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(buscarCapacidadesCaptura).mockResolvedValue({ complementoFotografico: true });
  });

  it("separa itens registrados de pontos a esclarecer e oferece a foto para ambos, inclusive o já respondido", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComReferencias());
    render(<ChecklistScreen vistoriaId={10} />);

    const registrados = await screen.findByRole("group", { name: "Itens registrados" });
    const aEsclarecer = screen.getByRole("group", { name: "Pontos a esclarecer" });
    expect(within(registrados).getByText("Paredes · umidade ou mofo")).toBeDefined();
    expect(within(aEsclarecer).getByText("Paredes · trinca ou fissura")).toBeDefined();
    expect(within(registrados).getAllByRole("button", { name: /Fotografar o detalhe/ })).toHaveLength(1);
    expect(within(aEsclarecer).getAllByRole("button", { name: /Fotografar o detalhe/ })).toHaveLength(1);
  });

  it("sem capacidade a lista continua como antes, sem separação nem botão", async () => {
    vi.mocked(buscarCapacidadesCaptura).mockResolvedValue({ complementoFotografico: false });
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComReferencias());
    render(<ChecklistScreen vistoriaId={10} />);
    await screen.findByText("Paredes · trinca ou fissura");
    await waitFor(() => expect(buscarCapacidadesCaptura).toHaveBeenCalled());

    expect(screen.queryByRole("group", { name: "Itens registrados" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Fotografar o detalhe/ })).toBeNull();
  });

  it("abrir e cancelar o sheet não reabre a vistoria nem envia nada", async () => {
    const user = userEvent.setup();
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComReferencias());
    render(<ChecklistScreen vistoriaId={10} />);
    const aEsclarecer = await screen.findByRole("group", { name: "Pontos a esclarecer" });

    await user.click(within(aEsclarecer).getByRole("button", { name: /Fotografar o detalhe/ }));
    await user.click(within(await screen.findByRole("dialog", { name: "Detalhe do ponto" })).getByRole("button", { name: "Cancelar" }));

    expect(reabrirParaNovasFotos).not.toHaveBeenCalled();
    expect(enviarComplemento).not.toHaveBeenCalled();
  });

  it("o fechamento mostra esclarecimentos sem conclusão e pontos que seguiram sem esclarecimento", async () => {
    const user = userEvent.setup();
    const result = vistoriaComReferencias();
    result.apontamentos = result.apontamentos!.map((a) => ({ ...a, respondido: true, decisao: "CONCORDO" }));
    result.manifestacoes = [0, 1].map((indice) => ({
      imagemId: 8, indiceAchado: indice, decisao: "CONCORDO" as const, contexto: null, tipoCorrigido: null, revisadoEm: "2026-10-08T10:05:00",
    }));
    result.analiseIa!.complementos = [
      { complementoId: "c1", origem: { imagemId: 8, indiceAchado: 0, analiseHash: HASH }, imagemDetalheId: 20, dispensado: false,
        correspondencia: "MESMA_REGIAO", resultado: "INCONCLUSIVO", indicesAchadosRelacionados: [], limitacoes: [], manifestacoesAnteriores: null },
      { complementoId: "c2", origem: { imagemId: 8, indiceAchado: 1, analiseHash: HASH }, imagemDetalheId: 21, dispensado: true,
        correspondencia: null, resultado: null, indicesAchadosRelacionados: [], limitacoes: [], manifestacoesAnteriores: null },
    ];
    vi.mocked(buscarVistoria).mockResolvedValue(result);
    render(<ChecklistScreen vistoriaId={10} />);

    await user.click(await screen.findByRole("button", { name: "Finalizar vistoria" }));

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("1 esclarecimento por foto sem conclusão")).toBeDefined();
    expect(within(dialog).getByText("1 ponto seguiu sem esclarecimento")).toBeDefined();
    expect(within(dialog).getByRole("button", { name: "Gerar relatório parcial" })).toHaveProperty("disabled", true);
  });
});

describe("ChecklistScreen — respostas registradas e não avaliados (U01)", () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it("não avaliado aparece separado das respostas registradas e nunca vira confirmação", async () => {
    const result = vistoriaParcial();
    result.analiseIa!.imagens[0].achados.push({ ...result.analiseIa!.imagens[0].achados[0], indice: 2, area: "Piso", descricao: "Rodapé" });
    result.manifestacoes = [
      { imagemId: 8, indiceAchado: 0, decisao: "CONCORDO", contexto: null, tipoCorrigido: null, revisadoEm: "2026-10-08T10:05:00" },
      { imagemId: 8, indiceAchado: 1, decisao: "CONTEXTO_ADICIONAL", contexto: "Não consigo avaliar agora no local.", tipoCorrigido: null, revisadoEm: "2026-10-08T10:06:00" },
      { imagemId: 8, indiceAchado: 2, decisao: "CONTESTO", contexto: "É sombra", tipoCorrigido: null, revisadoEm: "2026-10-08T10:07:00" },
    ];
    vi.mocked(buscarVistoria).mockResolvedValue(result);
    render(<ChecklistScreen vistoriaId={10} />);

    expect(await screen.findByText("3 de 3 respostas registradas")).toBeDefined();
    expect(screen.getByText("1 não avaliado")).toBeDefined();
    expect(screen.queryByText(/%/)).toBeNull();
  });

  it("sem pontos não avaliados o selo extra não aparece", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaParcial());
    render(<ChecklistScreen vistoriaId={10} />);

    expect(await screen.findByText("1 de 2 respostas registradas")).toBeDefined();
    expect(screen.queryByText(/não avaliado/)).toBeNull();
  });
});

describe("ChecklistScreen — gravidade com o mesmo vocabulário do relatório (RF-1, RF-2)", () => {
  function comTresGravidades(): VistoriaResponse {
    const result = vistoria();
    const base = result.analiseIa!.imagens[0].achados[0];
    result.analiseIa!.imagens[0].achados = [
      { ...base, indice: 0, gravidade: "ALTA", gravidadeNormalizada: "ALTA" },
      { ...base, indice: 1, area: "Fissura", gravidade: "MEDIA", gravidadeNormalizada: "MEDIA" },
      { ...base, indice: 2, area: "Risco", gravidade: "MEDIA", gravidadeNormalizada: "MEDIA" },
    ];
    return result;
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("resumo separa atenção de checar em vez de somar tudo como 'atenções'", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(comTresGravidades());
    render(<ChecklistScreen vistoriaId={10} />);
    await screen.findByRole("heading", { name: "Checklist da vistoria" });
    const resumo = document.querySelector(".checklist-summary")!;
    expect(resumo.querySelector(".etiqueta-gravidade--atencao")?.textContent).toBe("1 atenção");
    expect(resumo.querySelector(".etiqueta-gravidade--checar")?.textContent).toBe("2 checar");
    expect(resumo.textContent).not.toMatch(/atenções/);
  });

  it("cada item mostra a gravidade à parte e o estado em selo neutro", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(comTresGravidades());
    render(<ChecklistScreen vistoriaId={10} />);
    await screen.findByRole("heading", { name: "Checklist da vistoria" });
    const itens = Array.from(document.querySelectorAll(".checklist-item"));
    expect(itens.map((i) => i.querySelector(".report-finding__gravidade")?.textContent)).toEqual(["Atenção", "Checar", "Checar"]);
    const pendente = within(itens[0] as HTMLElement).getByText("Pendente");
    expect(pendente.className).toContain("badge--neutral");
  });

  it("herói mostra o progresso das respostas em anel, não um ícone de rádio", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaParcial());
    render(<ChecklistScreen vistoriaId={10} />);
    const anel = await screen.findByRole("img", { name: "1 de 2 respostas registradas" });
    expect(anel.textContent).toBe("1/2");
    expect(document.querySelector(".checklist-hero__dot")).toBeNull();
  });

  it("título de cada ambiente traz o ícone do cômodo", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria());
    render(<ChecklistScreen vistoriaId={10} />);
    await screen.findByRole("heading", { name: "Checklist da vistoria" });
    expect(document.querySelector(".checklist-group__title .ambiente-icone--sala")).not.toBeNull();
  });
});
