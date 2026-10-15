import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api";
import { RelatorioScreen } from "./RelatorioScreen";
import { contarPedidosDeCorrecao } from "./report-export";
import { baixarRelatorioPdf, buscarVistoria, concluirRelatorio, excluirVistoria } from "./vistoria-service";
import type { VistoriaResponse } from "./types";

const { router } = vi.hoisted(() => ({ router: { push: vi.fn(), replace: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("./vistoria-service", () => ({
  buscarVistoria: vi.fn(),
  baixarRelatorioPdf: vi.fn(),
  concluirRelatorio: vi.fn(),
  excluirVistoria: vi.fn(),
}));

function vistoria(): VistoriaResponse {
  return {
    id: 10, version: 3, clienteId: 1, status: "RELATORIO_DISPONIVEL", endereco: "Apto 704 · Ed. Alvorada", tipoImovel: "APARTAMENTO",
    ambientes: [{ id: 5, tipo: "SALA", nome: "Sala", ordem: 0 }], dataCriacao: "2026-10-08T10:00:00", dataConclusao: "2026-10-08T11:00:00",
    imagens: [{ id: 8, ambienteId: 5, ambienteNome: "Sala", categoria: "VISAO_GERAL", protocoloItem: null, dataUpload: "2026-10-08T10:01:00", conteudoUrl: "/imagem/8", statusAnalise: "CONCLUIDA" }],
    analiseIa: { version: 1, execucao: null, imagens: [], ambientes: [], resultadoGeral: "APROVADO", motivoResultadoGeral: null }, manifestacoes: [],
  };
}

function comNaoAvaliado(): VistoriaResponse {
  const base = vistoria();
  const apontamento = (id: string, indiceAchado: number, decisao: string) => ({
    id, ambienteId: 5, ambienteNome: "Sala", elemento: "PAREDES", defeito: "UMIDADE", titulo: `Item ${id}`,
    gravidade: "MEDIA" as const, confianca: "ALTA" as const, representante: { imagemId: 8, indiceAchado },
    membros: [{ imagemId: 8, indiceAchado }], fotos: [8], respondido: true, decisao,
  });
  return {
    ...base,
    apontamentos: [apontamento("a-8-0", 0, "CONCORDO"), apontamento("a-8-1", 1, "CONTEXTO_ADICIONAL")],
    manifestacoes: [
      { imagemId: 8, indiceAchado: 0, decisao: "CONCORDO", contexto: null, tipoCorrigido: null, revisadoEm: "2026-10-08T10:05:00" },
      { imagemId: 8, indiceAchado: 1, decisao: "CONTEXTO_ADICIONAL", contexto: "Não consigo avaliar agora no local.", tipoCorrigido: null, revisadoEm: "2026-10-08T10:06:00" },
    ],
  };
}

describe("RelatorioScreen — rodapé de ações enxuto", () => {
  beforeEach(() => { vi.mocked(baixarRelatorioPdf).mockResolvedValue(new Blob(["pdf"])); });

  it("com o relatório pronto, as ações do rodapé usam a disposição compacta em duas linhas", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(comNaoAvaliado());
    render(<RelatorioScreen vistoriaId={10} />);
    await screen.findByRole("heading", { name: "Relatório pronto" });
    const rodape = document.querySelector(".screen__footer")!;
    expect(rodape.classList.contains("report-footer")).toBe(true);
    const nomes = Array.from(rodape.querySelectorAll("button")).map((b) => b.textContent?.trim());
    expect(nomes).toEqual(["Baixar PDF", "Preparar envio", "Voltar ao início", "Mais opções"]);
  });

  it("sem relatório pronto o rodapé mantém a disposição em coluna", async () => {
    const pendente = comNaoAvaliado();
    pendente.status = "REVISAO_PENDENTE";
    vi.mocked(buscarVistoria).mockResolvedValue(pendente);
    render(<RelatorioScreen vistoriaId={10} />);
    await screen.findByRole("button", { name: "Voltar ao início" });
    expect(document.querySelector(".screen__footer")!.classList.contains("report-footer")).toBe(false);
  });
});

describe("RelatorioScreen — apontamentos identificam o ambiente", () => {
  function comDoisAmbientes(): VistoriaResponse {
    const base = vistoria();
    const achado = (indice: number, descricao: string) => ({
      indice, criterio: null, area: "Parede", tipo: "UMIDADE", descricao, evidencia: "Foto", impacto: null,
      gravidade: "MEDIA", gravidadeNormalizada: "MEDIA" as const, confianca: "ALTA", confiancaNormalizada: "ALTA" as const,
      recomendacao: "Conferir", localizacao: "Parede da janela", mensagemGuiada: null, areaMarcada: null,
    });
    const apontamento = (id: string, ambienteId: number, ambienteNome: string, imagemId: number) => ({
      id, ambienteId, ambienteNome, elemento: "PAREDES", defeito: "UMIDADE_MOFO", titulo: "Paredes · umidade ou mofo",
      gravidade: "MEDIA" as const, confianca: "ALTA" as const, representante: { imagemId, indiceAchado: 0 },
      membros: [{ imagemId, indiceAchado: 0 }], fotos: [imagemId], respondido: true, decisao: "CONCORDO",
    });
    return {
      ...base,
      ambientes: [{ id: 5, tipo: "SALA", nome: "Sala", ordem: 0 }, { id: 6, tipo: "COZINHA", nome: "Cozinha", ordem: 1 }],
      apontamentos: [apontamento("a-8-0", 5, "Sala", 8), apontamento("a-9-0", 6, "Cozinha", 9)],
      analiseIa: {
        ...base.analiseIa!,
        imagens: [8, 9].map((imagemId) => ({
          imagemId, storagePath: null, identificadorAnalise: null, ambiente: { id: imagemId === 8 ? 5 : 6, nome: imagemId === 8 ? "Sala" : "Cozinha", categoria: "VISAO_GERAL" as const },
          resumoGeral: null, limitacoes: [], orientacaoNovaCaptura: null, qualidade: null, achados: [achado(0, "Foram simuladas manchas escuras.")],
        })),
      },
      manifestacoes: [
        { imagemId: 8, indiceAchado: 0, decisao: "CONCORDO", contexto: null, tipoCorrigido: null, revisadoEm: "2026-10-08T10:05:00" },
        { imagemId: 9, indiceAchado: 0, decisao: "CONCORDO", contexto: null, tipoCorrigido: null, revisadoEm: "2026-10-08T10:06:00" },
      ],
    };
  }

  beforeEach(() => { vi.mocked(baixarRelatorioPdf).mockResolvedValue(new Blob(["pdf"])); });

  it("cada cartão diz em qual ambiente está, com o título curto em destaque", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(comDoisAmbientes());
    render(<RelatorioScreen vistoriaId={10} />);
    await screen.findByRole("heading", { name: "Relatório pronto" });

    const cartoes = document.querySelectorAll(".report-finding");
    expect(cartoes).toHaveLength(2);
    expect(cartoes[0].querySelector(".report-finding__ambiente")?.textContent).toBe("Sala");
    expect(cartoes[1].querySelector(".report-finding__ambiente")?.textContent).toBe("Cozinha");
    for (const cartao of Array.from(cartoes)) {
      expect(cartao.querySelector("strong")?.textContent).toBe("Paredes · umidade ou mofo");
      expect(cartao.textContent).toContain("Foram simuladas manchas escuras.");
    }
  });

  it("herói resume por gravidade com frase derivada das contagens (V3-6)", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(comDoisAmbientes());
    render(<RelatorioScreen vistoriaId={10} />);
    await screen.findByRole("heading", { name: "Relatório pronto" });
    const heroi = document.querySelector(".report-hero")!;
    expect(heroi.querySelector(".report-hero__total strong")?.textContent).toBe("2");
    expect(heroi.querySelector(".report-hero__frase")?.textContent).toBe("Os 2 apontamentos são para checar.");
    expect(heroi.querySelector(".etiqueta-gravidade--checar")?.textContent).toBe("2 checar");
    expect(heroi.querySelector(".etiqueta-gravidade--atencao")).toBeNull();
  });

  it("cada apontamento traz a etiqueta de gravidade e mantém o selo de leitura (V3-6)", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(comDoisAmbientes());
    render(<RelatorioScreen vistoriaId={10} />);
    await screen.findByRole("heading", { name: "Relatório pronto" });
    for (const cartao of Array.from(document.querySelectorAll(".report-finding"))) {
      expect(cartao.querySelector(".report-finding__gravidade.gravidade--checar")?.textContent).toBe("Checar");
      expect(cartao.querySelector(".badge")?.textContent).toBe("Registrado");
    }
  });

  it("bloco por ambiente com a contagem de apontamentos (V3-7)", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(comDoisAmbientes());
    render(<RelatorioScreen vistoriaId={10} />);
    await screen.findByRole("heading", { name: "Relatório pronto" });
    const blocos = Array.from(document.querySelectorAll(".report-ambiente"));
    expect(blocos.map((b) => b.querySelector("strong")?.textContent)).toEqual(["Sala", "Cozinha"]);
    expect(blocos[0].textContent).toContain("1 apontamento");
    expect(blocos[0].querySelector(".ambiente-icone--sala")).not.toBeNull();
    expect(blocos[1].querySelector(".ambiente-icone--cozinha")).not.toBeNull();
  });

  it("não repete o nome do ambiente como localização", async () => {
    const result = comDoisAmbientes();
    result.analiseIa!.imagens = []; // sem achado representante: antes o ambiente virava a "localização"
    vi.mocked(buscarVistoria).mockResolvedValue(result);
    render(<RelatorioScreen vistoriaId={10} />);
    await screen.findByRole("heading", { name: "Relatório pronto" });
    const cartao = document.querySelector(".report-finding")!;
    expect(cartao.textContent?.match(/Sala/g)).toHaveLength(1);
  });
});

describe("RelatorioScreen — leitura das decisões (T09)", () => {
  beforeEach(() => {
    vi.mocked(baixarRelatorioPdf).mockResolvedValue(new Blob(["pdf"]));
  });

  it("não avaliação aparece como Não avaliado, nunca como confirmada ou contexto", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(comNaoAvaliado());
    render(<RelatorioScreen vistoriaId={10} />);
    expect(await screen.findByText("Não avaliado por você")).toBeDefined();
    expect(screen.getByText("Não avaliado")).toBeDefined();
    expect(screen.queryByText("Contexto acrescentado por você")).toBeNull();
    expect(screen.getAllByText("Confirmado por você")).toHaveLength(1);
  });

  it("não pede correção de apontamento não avaliado", () => {
    expect(contarPedidosDeCorrecao(comNaoAvaliado())).toBe(1);
  });
});

describe("RelatorioScreen", () => {
  beforeEach(() => {
    router.push.mockReset();
    router.replace.mockReset();
    vi.mocked(excluirVistoria).mockReset();
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria());
    vi.mocked(concluirRelatorio).mockClear();
    vi.mocked(concluirRelatorio).mockResolvedValue(vistoria());
    vi.mocked(baixarRelatorioPdf).mockReset();
    vi.mocked(baixarRelatorioPdf).mockResolvedValue(new Blob(["pdf"]));
  });

  it("entrada direta no relatório não ignora a revisão final de uma vistoria parcial", async () => {
    const user = userEvent.setup();
    vi.mocked(buscarVistoria).mockResolvedValue({ ...comNaoAvaliado(), status: "REVISAO_PENDENTE", dataConclusao: null });
    render(<RelatorioScreen vistoriaId={10} />);
    await user.click(await screen.findByRole("button", { name: "Revisar antes de finalizar" }));
    expect(concluirRelatorio).not.toHaveBeenCalled();
    expect(router.push).toHaveBeenCalledWith("/imovel/10/checklist");
  });

  it("ambiente sem apontamentos aparece como tal, sem afirmar que está livre de problemas (V3-7)", async () => {
    render(<RelatorioScreen vistoriaId={10} />);
    await screen.findByRole("heading", { name: "Relatório pronto" });
    expect(document.querySelector(".report-ambiente")?.textContent).toContain("Sem apontamentos");
    expect(document.querySelector(".report-hero__frase")?.textContent).toBe("A IA não registrou apontamentos nas fotos enviadas.");
  });

  it("apresenta o relatório pronto no card editorial do v1", async () => {
    render(<RelatorioScreen vistoriaId={10} />);
    expect(await screen.findByRole("heading", { name: "Relatório pronto" })).toBeDefined();
    expect(screen.getByRole("main").classList.contains("report-screen")).toBe(true);
    expect(screen.getByText("foto")).toBeDefined();
  });

  it("mostra o dia local da formalização quando o UTC ocorreu logo após a meia-noite", async () => {
    // A formalização logo após a meia-noite UTC ainda é o dia anterior em São Paulo;
    // a criação nunca é exibida como data da visita (U03).
    vi.mocked(buscarVistoria).mockResolvedValue({ ...vistoria(), dataCriacao: "2026-10-09T00:03:48", dataConclusao: "2026-10-09T00:03:48" });
    render(<RelatorioScreen vistoriaId={10} />);
    expect(await screen.findByText("Relatório formalizado em 08/10/2026")).toBeDefined();
    expect(screen.queryByText(/09\/10\/2026/)).toBeNull();
  });

  it("mostra 'Vistoria em {data e hora}' no cabeçalho quando dataVistoria está definida", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue({
      ...vistoria(),
      dataVistoria: "2026-10-15T13:30:00Z",
    });
    render(<RelatorioScreen vistoriaId={10} />);
    expect(await screen.findByText(/Vistoria em 15\/10\/2026.*10:30/)).toBeDefined();
  });

  it("exibe prazos como informação geral, sem data-limite derivada das datas do app", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue({
      ...vistoria(),
      dataVistoria: "2026-10-15T13:30:00Z",
    });
    render(<RelatorioScreen vistoriaId={10} />);
    const card = await screen.findByRole("region", { name: "Prazos para reclamar" });
    expect(card.textContent).toContain("entrega efetiva");
    expect(card.textContent).toMatch(/o app não registra/);
    expect(card.textContent).not.toMatch(/até \d{2}\/\d{2}\/\d{4}/);
    expect(card.textContent).not.toMatch(/encerrado/i);
    expect(within(card).getByRole("link", { name: /Código de Defesa do Consumidor/ }).getAttribute("href"))
      .toMatch(/^https:\/\/www\.planalto\.gov\.br\//);
    expect(within(card).getByRole("link", { name: /Código Civil/ })).toBeDefined();
  });

  it("não exibe o cartão Prazos para reclamar quando o relatório ainda não está formalizado", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue({
      ...vistoria(),
      status: "REVISAO_PENDENTE",
      dataConclusao: null,
    });
    render(<RelatorioScreen vistoriaId={10} />);
    await screen.findByRole("heading", { name: "Relatório ainda não formalizado" });
    expect(screen.queryByRole("heading", { name: "Prazos para reclamar" })).toBeNull();
  });

  it("não anuncia PDF pronto nem libera download ao encaminhar para a revisão final", async () => {
    const user = userEvent.setup();
    vi.mocked(buscarVistoria).mockResolvedValue({ ...vistoria(), status: "REVISAO_PENDENTE", dataConclusao: null });
    render(<RelatorioScreen vistoriaId={10} />);
    expect(await screen.findByRole("heading", { name: "Relatório ainda não formalizado" })).toBeDefined();
    expect(screen.getAllByRole("button", { name: "Baixar PDF" }).every((button) => (button as HTMLButtonElement).disabled)).toBe(true);
    await user.click(screen.getByRole("button", { name: "Revisar antes de finalizar" }));
    expect(concluirRelatorio).not.toHaveBeenCalled();
    expect(router.push).toHaveBeenCalledWith("/imovel/10/checklist");
    expect(screen.queryByRole("heading", { name: "Relatório pronto" })).toBeNull();
  });

  it("separa apontamento da IA de contestação do cliente", async () => {
    const achado = {
      indice: 0, criterio: null, area: "Parede", tipo: "UMIDADE", descricao: "Mancha detectada", evidencia: "Foto",
      impacto: null, gravidade: "MEDIA", gravidadeNormalizada: "MEDIA" as const, confianca: "ALTA",
      confiancaNormalizada: "ALTA" as const, recomendacao: "Conferir", localizacao: null, mensagemGuiada: null, areaMarcada: null,
    };
    const base = vistoria();
    vi.mocked(buscarVistoria).mockResolvedValue({
      ...base,
      analiseIa: { ...base.analiseIa!, imagens: [{
        imagemId: 8, storagePath: null, identificadorAnalise: null, ambiente: { id: 5, nome: "Sala", categoria: "VISAO_GERAL" },
        resumoGeral: null, limitacoes: [], orientacaoNovaCaptura: null, qualidade: null, achados: [achado],
      }] },
      manifestacoes: [{ imagemId: 8, indiceAchado: 0, decisao: "CONTESTO", contexto: "Área já reparada", tipoCorrigido: null, revisadoEm: "2026-10-08T10:30:00" }],
    });
    render(<RelatorioScreen vistoriaId={10} />);
    expect(await screen.findByText("Mancha detectada")).toBeDefined();
    expect(screen.getByText("Contestado", { exact: true })).toBeDefined();
    expect(screen.getByText(/Contestado por você/)).toBeDefined();
    expect(screen.getByText("Área já reparada")).toBeDefined();
  });

  it("interpreta uma contestação legada sem apresentá-la como confirmação", async () => {
    const base = vistoria();
    vi.mocked(buscarVistoria).mockResolvedValue({
      ...base,
      analiseIa: { ...base.analiseIa!, imagens: [{
        imagemId: 8, storagePath: null, identificadorAnalise: null,
        ambiente: { id: 5, nome: "Sala", categoria: "VISAO_GERAL" }, resumoGeral: null, limitacoes: [],
        orientacaoNovaCaptura: null, qualidade: null,
        achados: [{ indice: 0, criterio: null, area: "Parede", tipo: "UMIDADE", descricao: "Mancha",
          evidencia: "Foto", impacto: null, gravidade: "MEDIA", gravidadeNormalizada: "MEDIA",
          confianca: "ALTA", confiancaNormalizada: "ALTA", recomendacao: "Conferir", localizacao: null,
          mensagemGuiada: null, areaMarcada: null }],
      }] },
      manifestacoes: [{ imagemId: 8, indiceAchado: 0, decisao: "REJEITADO", contexto: "Não é umidade", tipoCorrigido: null, revisadoEm: "2026-10-08T10:30:00" }],
    });
    render(<RelatorioScreen vistoriaId={10} />);
    expect(await screen.findByText("Contestado por você")).toBeDefined();
    expect(screen.queryByText("Confirmado por você")).toBeNull();
  });

  it("não formaliza antes de conferir o apontamento", async () => {
    const base = vistoria();
    vi.mocked(buscarVistoria).mockResolvedValue({
      ...base,
      status: "REVISAO_PENDENTE",
      analiseIa: { ...base.analiseIa!, imagens: [{
        imagemId: 8, storagePath: null, identificadorAnalise: null,
        ambiente: { id: 5, nome: "Sala", categoria: "VISAO_GERAL" }, resumoGeral: null, limitacoes: [],
        orientacaoNovaCaptura: null, qualidade: null,
        achados: [{ indice: 0, criterio: null, area: "Parede", tipo: "UMIDADE", descricao: "Mancha",
          evidencia: "Foto", impacto: null, gravidade: "MEDIA", gravidadeNormalizada: "MEDIA",
          confianca: "ALTA", confiancaNormalizada: "ALTA", recomendacao: "Conferir", localizacao: null,
          mensagemGuiada: null, areaMarcada: null }],
      }] },
    });
    const user = userEvent.setup();
    render(<RelatorioScreen vistoriaId={10} />);
    const formalizar = await screen.findByRole("button", { name: "Revisar antes de finalizar" });
    expect(formalizar).toHaveProperty("disabled", true);
    await user.click(screen.getByRole("button", { name: "Conferir 1 apontamento" }));
    expect(router.push).toHaveBeenCalledWith("/imovel/10/verificacao");
    expect(concluirRelatorio).not.toHaveBeenCalled();
  });

  it("exibe o código de verificação do relatório quando disponível", async () => {
    const base = vistoria();
    base.relatorioCodigoVerificacao = "ABCD1234EF56";
    vi.mocked(buscarVistoria).mockResolvedValue(base);

    render(<RelatorioScreen vistoriaId={10} />);
    expect(await screen.findByText("Código de verificação: ABCD1234EF56")).toBeDefined();
  });

  describe("Download iOS e Compartilhamento (D1)", () => {
    it("não revoga a URL do objeto no mesmo tique do clique e limpa ao desmontar", async () => {
      const user = userEvent.setup();
      const createObjectURL = vi.fn(() => "blob:relatorio-pdf");
      const revokeObjectURL = vi.fn();
      const originalCreate = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
      const originalRevoke = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");
      Object.defineProperty(URL, "createObjectURL", { configurable: true, writable: true, value: createObjectURL });
      Object.defineProperty(URL, "revokeObjectURL", { configurable: true, writable: true, value: revokeObjectURL });

      try {
        const { unmount } = render(<RelatorioScreen vistoriaId={10} />);
        const baixarBtn = (await screen.findAllByRole("button", { name: "Baixar PDF" }))[0];

        await user.click(baixarBtn);

        expect(createObjectURL).toHaveBeenCalled();
        // Não pode revogar no mesmo tique para não quebrar Safari do iOS
        expect(revokeObjectURL).not.toHaveBeenCalled();

        unmount();
        // Ao desmontar a tela, deve revogar as URLs criadas
        expect(revokeObjectURL).toHaveBeenCalledWith("blob:relatorio-pdf");
      } finally {
        if (originalCreate) Object.defineProperty(URL, "createObjectURL", originalCreate);
        if (originalRevoke) Object.defineProperty(URL, "revokeObjectURL", originalRevoke);
      }
    });

    it("conta apontamentos consolidados e ignora sujeira nas estatísticas e na lista", async () => {
      const base = vistoria();
      const result: VistoriaResponse = {
        ...base,
        apontamentos: [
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
            respondido: true,
            decisao: "CONCORDO",
          },
        ],
        limpezaPendente: [
          {
            ambienteId: 5,
            ambienteNome: "Sala",
            elementos: ["PISO_RODAPE", "PORTA"],
            membros: [{ imagemId: 8, indiceAchado: 4 }],
          },
        ],
        manifestacoes: [
          {
            imagemId: 8,
            indiceAchado: 0,
            decisao: "CONCORDO",
            contexto: null,
            tipoCorrigido: null,
            revisadoEm: "2026-10-08T10:05:00",
          },
        ],
      };
      vi.mocked(buscarVistoria).mockResolvedValue(result);

      render(<RelatorioScreen vistoriaId={10} />);
      expect(await screen.findByRole("heading", { name: "Relatório pronto" })).toBeDefined();
      expect(screen.getAllByText("1").length).toBe(3);
      expect(screen.getByText("apontamento")).toBeDefined();
      expect(screen.queryByText("apontamentos")).toBeNull();
      expect(screen.getByText("Porta · dano superficial")).toBeDefined();
      expect(screen.getByText("Confirmado por você")).toBeDefined();
    });
  });

  describe("datas e rodapé (U03)", () => {
    it("rotula vistoria e formalização com significados distintos", async () => {
      vi.mocked(buscarVistoria).mockResolvedValue({ ...vistoria(), dataVistoria: "2026-10-05T13:00:00Z" });
      render(<RelatorioScreen vistoriaId={10} />);
      expect(await screen.findByText(/Vistoria em 05\/10\/2026/)).toBeDefined();
      expect(screen.getByText("Relatório formalizado em 08/10/2026")).toBeDefined();
    });

    it("sem data da vistoria declara a ausência e não usa criação como visita", async () => {
      render(<RelatorioScreen vistoriaId={10} />);
      expect(await screen.findByText("Data da vistoria não informada")).toBeDefined();
      expect(screen.getByText("Relatório formalizado em 08/10/2026")).toBeDefined();
      expect(screen.queryByText(/Vistoria em/)).toBeNull();
    });

    it("sem data agendada, informa quando as fotos foram registradas (RF-10, sem chamar isso de visita)", async () => {
      render(<RelatorioScreen vistoriaId={10} />);
      expect(await screen.findByText("Fotos registradas em 08/10/2026")).toBeDefined();
      expect(screen.queryByText(/Vistoria em/)).toBeNull();
    });

    it("prioriza Baixar PDF e mantém Excluir fora do rodapé principal", async () => {
      render(<RelatorioScreen vistoriaId={10} />);
      await screen.findByRole("heading", { name: "Relatório pronto" });
      const rodape = document.querySelector(".screen__footer") as HTMLElement;
      const botoes = within(rodape).getAllByRole("button").map((b) => b.textContent?.trim());
      expect(botoes.slice(0, 2)).toEqual(["Baixar PDF", "Preparar envio"]);
      expect(within(rodape).queryByRole("button", { name: "Excluir vistoria" })).toBeNull();
      expect(within(rodape).getByRole("button", { name: "Mais opções" })).toBeDefined();
    });

    it("Mais opções abre com teclado, fecha com Escape e devolve o foco", async () => {
      const user = userEvent.setup();
      render(<RelatorioScreen vistoriaId={10} />);
      const gatilho = await screen.findByRole("button", { name: "Mais opções" });
      await user.click(gatilho);
      expect(gatilho.getAttribute("aria-expanded")).toBe("true");
      expect(screen.getByRole("button", { name: "Excluir vistoria" })).toBeDefined();
      await user.keyboard("{Escape}");
      expect(screen.queryByRole("button", { name: "Excluir vistoria" })).toBeNull();
      expect(document.activeElement).toBe(gatilho);
    });
  });

  describe("exclusão de vistoria", () => {
    it("exclui o relatório formalizado após confirmação com aviso sobre PDF e redireciona", async () => {
      const user = userEvent.setup();
      const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
      vi.mocked(excluirVistoria).mockResolvedValue(undefined);

      render(<RelatorioScreen vistoriaId={10} />);
      expect(await screen.findByRole("heading", { name: "Relatório pronto" })).toBeDefined();

      await user.click(screen.getByRole("button", { name: "Mais opções" }));
      const excluirBtn = screen.getByRole("button", { name: "Excluir vistoria" });
      await user.click(excluirBtn);

      expect(confirmSpy).toHaveBeenCalledWith(
        expect.stringContaining("O relatório em PDF também será apagado. Baixe antes, se precisar.")
      );
      expect(excluirVistoria).toHaveBeenCalledWith(10);
      expect(router.replace).toHaveBeenCalledWith("/?aviso=Vistoria%20exclu%C3%ADda");
      confirmSpy.mockRestore();
    });

    it("não exclui o relatório quando a pessoa cancela a confirmação", async () => {
      const user = userEvent.setup();
      const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);
      vi.mocked(excluirVistoria).mockResolvedValue(undefined);

      render(<RelatorioScreen vistoriaId={10} />);
      expect(await screen.findByRole("heading", { name: "Relatório pronto" })).toBeDefined();

      await user.click(screen.getByRole("button", { name: "Mais opções" }));
      const excluirBtn = screen.getByRole("button", { name: "Excluir vistoria" });
      await user.click(excluirBtn);

      expect(confirmSpy).toHaveBeenCalled();
      expect(excluirVistoria).not.toHaveBeenCalled();
      expect(router.replace).not.toHaveBeenCalled();
      confirmSpy.mockRestore();
    });
  });

  describe("preparar envio (T13)", () => {
    function comShare(share: ReturnType<typeof vi.fn>) {
      Object.defineProperty(navigator, "canShare", { configurable: true, writable: true, value: vi.fn(() => true) });
      Object.defineProperty(navigator, "share", { configurable: true, writable: true, value: share });
    }
    afterEach(() => {
      Reflect.deleteProperty(navigator, "canShare");
      Reflect.deleteProperty(navigator, "share");
    });

    it("Preparar envio abre a prévia sem baixar nada antes de uma ação", async () => {
      const user = userEvent.setup();
      render(<RelatorioScreen vistoriaId={10} />);
      expect(screen.queryByRole("button", { name: "Enviar à construtora" })).toBeNull();
      await user.click(await screen.findByRole("button", { name: "Preparar envio" }));
      expect(screen.getByRole("dialog", { name: "Preparar envio" })).toBeDefined();
      expect((screen.getByLabelText("Mensagem para a construtora") as HTMLTextAreaElement).value).toMatch(/^Olá! Segue em anexo/);
      expect(baixarRelatorioPdf).not.toHaveBeenCalled();
    });

    it("compartilha o PDF com o texto editado e não afirma que foi enviado", async () => {
      const share = vi.fn().mockResolvedValue(undefined);
      comShare(share);
      const user = userEvent.setup();
      render(<RelatorioScreen vistoriaId={10} />);
      await user.click(await screen.findByRole("button", { name: "Preparar envio" }));
      const campo = screen.getByLabelText("Mensagem para a construtora");
      await user.clear(campo);
      await user.type(campo, "Minha mensagem");
      await user.click(screen.getByRole("button", { name: "Compartilhar PDF e mensagem" }));
      expect(share).toHaveBeenCalledWith({ files: [expect.any(File)], title: "Relatório da vistoria", text: "Minha mensagem" });
      expect(await screen.findByText("Compartilhamento concluído no app escolhido. Confira nele se a mensagem foi enviada.")).toBeDefined();
    });

    it("cancelar o compartilhamento informa cancelamento sem erro", async () => {
      const abort = new Error("AbortError");
      abort.name = "AbortError";
      comShare(vi.fn().mockRejectedValue(abort));
      const user = userEvent.setup();
      render(<RelatorioScreen vistoriaId={10} />);
      await user.click(await screen.findByRole("button", { name: "Preparar envio" }));
      await user.click(screen.getByRole("button", { name: "Compartilhar PDF e mensagem" }));
      expect(await screen.findByText("Compartilhamento cancelado.")).toBeDefined();
      expect(screen.queryByText(/Não foi possível/)).toBeNull();
    });

    it("download do cabeçalho durante compartilhamento não duplica a requisição", async () => {
      comShare(vi.fn(() => new Promise(() => {})));
      const user = userEvent.setup();
      render(<RelatorioScreen vistoriaId={10} />);
      await user.click(await screen.findByRole("button", { name: "Preparar envio" }));
      await user.click(screen.getByRole("button", { name: "Compartilhar PDF e mensagem" }));
      await waitFor(() => expect(baixarRelatorioPdf).toHaveBeenCalledTimes(1));
      fireEvent.click(screen.getAllByRole("button", { name: "Baixar PDF" })[0]);
      expect(baixarRelatorioPdf).toHaveBeenCalledTimes(1);
    });

    it("clique duplo em Baixar PDF faz uma única requisição", async () => {
      vi.mocked(baixarRelatorioPdf).mockImplementation(() => new Promise(() => {}));
      render(<RelatorioScreen vistoriaId={10} />);
      const [baixar] = await screen.findAllByRole("button", { name: "Baixar PDF" });
      fireEvent.click(baixar);
      fireEvent.click(baixar);
      expect(baixarRelatorioPdf).toHaveBeenCalledTimes(1);
    });
  });

  describe("jornada por estado (T14)", () => {
    it("rascunho aberto no relatório volta aos ambientes", async () => {
      vi.mocked(buscarVistoria).mockResolvedValue({ ...vistoria(), status: "EM_RASCUNHO", dataConclusao: null });
      render(<RelatorioScreen vistoriaId={10} />);
      await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith("/imovel/10/ambientes"));
    });

    it("falha temporária de leitura permite tentar de novo", async () => {
      vi.mocked(buscarVistoria)
        .mockRejectedValueOnce(new ApiError({ type: "about:blank", title: "x", status: 500, detail: "Erro interno." }))
        .mockResolvedValueOnce(vistoria());
      const user = userEvent.setup();
      render(<RelatorioScreen vistoriaId={10} />);
      await user.click(await screen.findByRole("button", { name: "Tentar novamente" }));
      expect(await screen.findByRole("heading", { name: "Relatório pronto" })).toBeDefined();
    });
  });
});
