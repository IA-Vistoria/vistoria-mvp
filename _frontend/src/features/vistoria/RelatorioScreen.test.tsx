import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RelatorioScreen, contarPedidosDeCorrecao, montarTextoMensagem } from "./RelatorioScreen";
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

  it("apresenta o relatório pronto no card editorial do v1", async () => {
    render(<RelatorioScreen vistoriaId={10} />);
    expect(await screen.findByRole("heading", { name: "Relatório pronto" })).toBeDefined();
    expect(screen.getByRole("main").classList.contains("report-screen")).toBe(true);
    expect(screen.getByText("foto")).toBeDefined();
  });

  it("mostra o dia local quando a criação UTC ocorreu logo após a meia-noite", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue({ ...vistoria(), dataCriacao: "2026-10-09T00:03:48" });
    render(<RelatorioScreen vistoriaId={10} />);
    expect(await screen.findByText("08/10/2026")).toBeDefined();
    expect(screen.queryByText("09/10/2026")).toBeNull();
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

  it("não anuncia PDF pronto antes da formalização e só oferece download depois", async () => {
    const user = userEvent.setup();
    vi.mocked(buscarVistoria).mockResolvedValue({ ...vistoria(), status: "REVISAO_PENDENTE", dataConclusao: null });
    render(<RelatorioScreen vistoriaId={10} />);
    expect(await screen.findByRole("heading", { name: "Relatório ainda não formalizado" })).toBeDefined();
    expect(screen.getAllByRole("button", { name: "Baixar PDF" }).every((button) => (button as HTMLButtonElement).disabled)).toBe(true);
    await user.click(screen.getByRole("button", { name: "Formalizar relatório" }));
    expect(concluirRelatorio).toHaveBeenCalledWith(10);
    expect(await screen.findByRole("heading", { name: "Relatório pronto" })).toBeDefined();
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
    const formalizar = await screen.findByRole("button", { name: "Formalizar relatório" });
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

    it("exibe botão Compartilhar quando suportado e invoca navigator.share com o arquivo PDF", async () => {
      const user = userEvent.setup();
      const canShare = vi.fn(({ files }: { files?: File[] }) => Boolean(files?.length));
      const share = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, "canShare", { configurable: true, writable: true, value: canShare });
      Object.defineProperty(navigator, "share", { configurable: true, writable: true, value: share });

      try {
        render(<RelatorioScreen vistoriaId={10} />);
        const compartilharBtn = await screen.findByRole("button", { name: /Compartilhar/i });
        expect(compartilharBtn).toBeDefined();

        await user.click(compartilharBtn);

        expect(share).toHaveBeenCalledWith({
          files: [expect.any(File)],
          title: "Relatório da vistoria",
        });
      } finally {
        Reflect.deleteProperty(navigator, "canShare");
        Reflect.deleteProperty(navigator, "share");
      }
    });

    it("ignora cancelamento pelo usuário (AbortError) sem exibir toast de erro", async () => {
      const user = userEvent.setup();
      const canShare = vi.fn(() => true);
      const abortError = new Error("AbortError");
      abortError.name = "AbortError";
      const share = vi.fn().mockRejectedValue(abortError);
      Object.defineProperty(navigator, "canShare", { configurable: true, writable: true, value: canShare });
      Object.defineProperty(navigator, "share", { configurable: true, writable: true, value: share });

      try {
        render(<RelatorioScreen vistoriaId={10} />);
        const compartilharBtn = await screen.findByRole("button", { name: /Compartilhar/i });

        await user.click(compartilharBtn);

        expect(screen.queryByText(/Não foi possível compartilhar/)).toBeNull();
      } finally {
        Reflect.deleteProperty(navigator, "canShare");
        Reflect.deleteProperty(navigator, "share");
      }
    });

    it("não exibe botão Compartilhar quando navigator.canShare não suporta arquivos", async () => {
      render(<RelatorioScreen vistoriaId={10} />);
      await screen.findByRole("heading", { name: "Relatório pronto" });

      expect(screen.queryByRole("button", { name: /Compartilhar/i })).toBeNull();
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

  describe("exclusão de vistoria", () => {
    it("exclui o relatório formalizado após confirmação com aviso sobre PDF e redireciona", async () => {
      const user = userEvent.setup();
      const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
      vi.mocked(excluirVistoria).mockResolvedValue(undefined);

      render(<RelatorioScreen vistoriaId={10} />);
      expect(await screen.findByRole("heading", { name: "Relatório pronto" })).toBeDefined();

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

      const excluirBtn = screen.getByRole("button", { name: "Excluir vistoria" });
      await user.click(excluirBtn);

      expect(confirmSpy).toHaveBeenCalled();
      expect(excluirVistoria).not.toHaveBeenCalled();
      expect(router.replace).not.toHaveBeenCalled();
      confirmSpy.mockRestore();
    });
  });

  describe("enviar à construtora (G4)", () => {
    it("monta o texto sugerido com código de verificação quando presente", () => {
      const v = {
        ...vistoria(),
        endereco: "Rua das Flores, 100",
        dataConclusao: "2026-10-08T11:00:00",
        relatorioCodigoVerificacao: "SHA-999",
      };
      const texto = montarTextoMensagem(v, 3);
      expect(texto).toBe(
        "Olá! Segue o relatório da vistoria de entrega do imóvel Rua das Flores, 100, feita em 08/10/2026. Peço a correção dos 3 pontos listados antes da assinatura do termo de recebimento. Código de verificação: SHA-999."
      );
    });

    it("monta o texto sugerido sem código de verificação quando ausente", () => {
      const v = {
        ...vistoria(),
        endereco: "Rua das Flores, 100",
        dataConclusao: "2026-10-08T11:00:00",
        relatorioCodigoVerificacao: null,
      };
      const texto = montarTextoMensagem(v, 2);
      expect(texto).toBe(
        "Olá! Segue o relatório da vistoria de entrega do imóvel Rua das Flores, 100, feita em 08/10/2026. Peço a correção dos 2 pontos listados antes da assinatura do termo de recebimento."
      );
    });

    it("dispara navigator.share com o arquivo PDF e mensagem quando canShare suporta", async () => {
      const user = userEvent.setup();
      const canShare = vi.fn(({ files }: { files?: File[] }) => Boolean(files?.length));
      const share = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, "canShare", { configurable: true, writable: true, value: canShare });
      Object.defineProperty(navigator, "share", { configurable: true, writable: true, value: share });

      try {
        render(<RelatorioScreen vistoriaId={10} />);
        const enviarBtn = await screen.findByRole("button", { name: "Enviar à construtora" });
        await user.click(enviarBtn);

        expect(share).toHaveBeenCalledWith({
          files: [expect.any(File)],
          title: "Relatório da vistoria",
          text: expect.stringContaining("Olá! Segue o relatório"),
        });
      } finally {
        Reflect.deleteProperty(navigator, "canShare");
        Reflect.deleteProperty(navigator, "share");
      }
    });

    it("faz fallback para download e copia texto no clipboard quando sem suporte a share", async () => {
      const user = userEvent.setup();
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        writable: true,
        value: { writeText },
      });
      const originalCreate = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
      const originalRevoke = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");
      const createObjectURL = vi.fn(() => "blob:relatorio-pdf");
      const revokeObjectURL = vi.fn();
      Object.defineProperty(URL, "createObjectURL", { configurable: true, writable: true, value: createObjectURL });
      Object.defineProperty(URL, "revokeObjectURL", { configurable: true, writable: true, value: revokeObjectURL });

      try {
        render(<RelatorioScreen vistoriaId={10} />);
        const enviarBtn = await screen.findByRole("button", { name: "Enviar à construtora" });
        await user.click(enviarBtn);

        expect(writeText).toHaveBeenCalledWith(expect.stringContaining("Olá! Segue o relatório"));
        expect(await screen.findByText(/PDF baixado e mensagem copiada/)).toBeDefined();
        // Não revoga a URL no mesmo tique do clique
        expect(revokeObjectURL).not.toHaveBeenCalled();
      } finally {
        Reflect.deleteProperty(navigator, "clipboard");
        if (originalCreate) Object.defineProperty(URL, "createObjectURL", originalCreate);
        if (originalRevoke) Object.defineProperty(URL, "revokeObjectURL", originalRevoke);
      }
    });

    it("ignora cancelamento (AbortError) ao enviar à construtora", async () => {
      const user = userEvent.setup();
      const canShare = vi.fn(() => true);
      const abortError = new Error("AbortError");
      abortError.name = "AbortError";
      const share = vi.fn().mockRejectedValue(abortError);
      Object.defineProperty(navigator, "canShare", { configurable: true, writable: true, value: canShare });
      Object.defineProperty(navigator, "share", { configurable: true, writable: true, value: share });

      try {
        render(<RelatorioScreen vistoriaId={10} />);
        const enviarBtn = await screen.findByRole("button", { name: "Enviar à construtora" });
        await user.click(enviarBtn);

        expect(screen.queryByText(/Não foi possível enviar/)).toBeNull();
      } finally {
        Reflect.deleteProperty(navigator, "canShare");
        Reflect.deleteProperty(navigator, "share");
      }
    });
  });
});

