import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RelatorioScreen } from "./RelatorioScreen";
import { buscarVistoria, concluirRelatorio } from "./vistoria-service";
import type { VistoriaResponse } from "./types";

const { router } = vi.hoisted(() => ({ router: { push: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("./vistoria-service", () => ({ buscarVistoria: vi.fn(), baixarRelatorioPdf: vi.fn(), concluirRelatorio: vi.fn() }));

function vistoria(): VistoriaResponse {
  return {
    id: 10, version: 3, clienteId: 1, status: "RELATORIO_DISPONIVEL", endereco: "Apto 704 · Ed. Alvorada", tipoImovel: "APARTAMENTO",
    ambientes: [{ id: 5, tipo: "SALA", nome: "Sala", ordem: 0 }], dataCriacao: "2026-10-08T10:00:00", dataConclusao: "2026-10-08T11:00:00",
    imagens: [{ id: 8, ambienteId: 5, ambienteNome: "Sala", categoria: "VISAO_GERAL", protocoloItem: null, dataUpload: "2026-10-08T10:01:00", conteudoUrl: "/imagem/8", statusAnalise: "CONCLUIDA" }],
    analiseIa: { version: 1, execucao: null, imagens: [], ambientes: [], resultadoGeral: "APROVADO", motivoResultadoGeral: null }, manifestacoes: [],
  };
}

describe("RelatorioScreen", () => {
  beforeEach(() => {
    router.push.mockReset();
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria());
    vi.mocked(concluirRelatorio).mockClear();
    vi.mocked(concluirRelatorio).mockResolvedValue(vistoria());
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
});

