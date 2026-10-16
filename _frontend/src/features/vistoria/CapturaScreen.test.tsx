import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CapturaScreen, POLL_INTERVAL_MS, POLL_TIMEOUT_MS } from "./CapturaScreen";
import {
  buscarAnaliseImagem, buscarAnalisesAmbiente, buscarCapacidadesCaptura, buscarComplemento, buscarComplementoPorSolicitacao,
  buscarEvidenciaUrl, buscarVistoria, dispensarComplemento, dispensarElementos, enviarComplemento, enviarImagem,
  listarComplementos, reanalisarComplemento, reanalisarImagem, removerImagem, submeterVistoria,
} from "./vistoria-service";
import type { AchadoAnaliseImagem, ComplementoFotografico, ImagemAnaliseResponse, ImagemVistoria, VistoriaResponse } from "./types";
import { ApiError } from "@/lib/api";
import { TEXTOS_FOTO, textoSemAchados } from "./conversa-textos";

const push = vi.fn();
const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace }) }));
vi.mock("./vistoria-service", () => ({
  buscarVistoria: vi.fn(),
  enviarImagem: vi.fn(),
  dispensarElementos: vi.fn(),
  buscarAnaliseImagem: vi.fn(),
  buscarAnalisesAmbiente: vi.fn(),
  buscarEvidenciaUrl: vi.fn(),
  reanalisarImagem: vi.fn(),
  removerImagem: vi.fn(),
  buscarCapacidadesCaptura: vi.fn(async () => ({ complementoFotografico: false })),
  listarComplementos: vi.fn(async () => []),
  buscarComplemento: vi.fn(),
  enviarComplemento: vi.fn(),
  buscarComplementoPorSolicitacao: vi.fn(async () => null),
  reanalisarComplemento: vi.fn(),
  dispensarComplemento: vi.fn(),
  submeterVistoria: vi.fn(),
}));

function vistoria(imagens: ImagemVistoria[] = []): VistoriaResponse {
  return {
    id: 10, version: 1, clienteId: 1, status: "EM_RASCUNHO", endereco: "Rua Teste",
    tipoImovel: "APARTAMENTO", ambientes: [{ id: 5, tipo: "SALA", nome: "Sala", ordem: 0 }],
    dataCriacao: "2026-01-01T00:00:00", dataConclusao: null, imagens,
    analiseIa: null, manifestacoes: [],
  };
}

function imagem(
  id: number,
  statusAnalise: ImagemVistoria["statusAnalise"] = "PENDENTE",
  categoria: ImagemVistoria["categoria"] = "VISAO_GERAL",
  elementoAlvo: string | null = null,
): ImagemVistoria {
  return { id, ambienteId: 5, ambienteNome: "Sala", categoria, protocoloItem: null,
    dataUpload: "2026-01-01T00:00:00", conteudoUrl: `/conteudo/${id}`, statusAnalise, elementoAlvo };
}

function analise(
  statusAnalise: ImagemAnaliseResponse["statusAnalise"],
  achados: AchadoAnaliseImagem[] = [],
  extras: Partial<ImagemAnaliseResponse> = {}
): ImagemAnaliseResponse {
  return { statusAnalise, qualidade: statusAnalise === "CONCLUIDA" ? "SUFICIENTE" : null, resumoGeral: null, achados, ...extras };
}

const achado: AchadoAnaliseImagem = {
  indice: 0, tipo: "FISSURA_APARENTE", descricao: "Fissura na parede", gravidade: "ALTA",
  confianca: "ALTA", localizacao: "Parede da janela",
  mensagemGuiada: "Fotografe de perto a fissura na parede da janela.", areaMarcada: null,
};

async function selecionarFoto() {
  const file = new File(["foto"], "foto.jpg", { type: "image/jpeg" });
  fireEvent.change(document.querySelector('input[type="file"]') as HTMLInputElement, { target: { files: [file] } });
}

function abrirRemocao(card: HTMLElement) {
  fireEvent.click(within(card).getByRole("button", { name: /^Mais ações da foto \d+$/ }));
  fireEvent.click(within(card).getByRole("button", { name: "Remover foto" }));
}

describe("CapturaScreen", () => {
  it("espera a análise da foto alvo e só então permite concluir o checklist", async () => {
    let concluir!: (lote: { imagemId: number; analise: ImagemAnaliseResponse }[]) => void;
    const fotos = [imagem(100, "CONCLUIDA"), imagem(101, "CONCLUIDA"), imagem(102, "CONCLUIDA"), imagem(103, "CONCLUIDA"), imagem(200, "PROCESSANDO", "DETALHE", "PORTA")];
    vi.mocked(buscarVistoria).mockResolvedValue({ ...vistoria(fotos), ambientes: [{ id: 5, tipo: "SALA", nome: "Sala", ordem: 0, elementosSugeridos: ["PORTA"] }] });
    vi.mocked(buscarAnalisesAmbiente).mockImplementationOnce(() => new Promise((resolve) => { concluir = resolve; }));
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    await waitFor(() => expect(buscarAnalisesAmbiente).toHaveBeenCalledOnce());
    expect(screen.getByRole("button", { name: "Continuar fotografando" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Continuar fotografando" }).className).toContain("button--secondary");
    expect(screen.queryByRole("button", { name: "Concluir Sala e avançar" })).toBeNull();
    expect(screen.getByText(/Aguarde o resultado/)).toBeDefined();
    await act(async () => concluir(fotos.map((foto) => ({ imagemId: foto.id, analise: analise("CONCLUIDA", [], foto.id === 200 ? { elementosVisiveis: ["PORTA"] } : {}) }))));
    expect(await screen.findByRole("button", { name: "Concluir Sala e avançar" })).toBeDefined();
    expect(screen.getByTestId("resposta-200").textContent).toContain("Marquei porta no checklist.");
  });

  it("retoma detalhes quando apenas a preferência de captura está indisponível", async () => {
    const original = Storage.prototype.getItem;
    const getter = vi.spyOn(Storage.prototype, "getItem").mockImplementation(function(this: Storage, key: string) {
      if (key.startsWith("vistoria.captura.pulou-detalhes")) throw new DOMException("Storage indisponível", "SecurityError");
      return original.call(this, key);
    });
    try {
      vi.mocked(buscarVistoria).mockResolvedValue({ ...vistoria([imagem(100, "CONCLUIDA"), imagem(200, "CONCLUIDA", "DETALHE", "PORTA")]), ambientes: [{ id: 5, tipo: "SALA", nome: "Sala", ordem: 0, elementosSugeridos: ["PORTA", "PAREDES"] }] });
      vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("CONCLUIDA", [], { elementosVisiveis: ["PORTA"] }));
      render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
      expect(await screen.findByRole("button", { name: "Fotografar paredes" })).toBeDefined();
    } finally { getter.mockRestore(); }
  });

  it("selecionar outro alvo muda a orientação atual, não a resposta da foto", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue({
      ...vistoria([imagem(100, "CONCLUIDA"), imagem(101, "CONCLUIDA"), imagem(102, "CONCLUIDA"), imagem(103, "CONCLUIDA"), imagem(200, "CONCLUIDA", "DETALHE", "PISO_RODAPE")]),
      ambientes: [{ id: 5, tipo: "SALA", nome: "Sala", ordem: 0, elementosSugeridos: ["PISO_RODAPE", "JANELA_ESQUADRIA", "PORTA"] }],
    });
    vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("CONCLUIDA", [], { elementosVisiveis: ["PISO_RODAPE"] }));
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    const resposta = await screen.findByTestId("resposta-200");
    await screen.findByRole("button", { name: "Fotografar janela" });
    const textoAntes = resposta.textContent;
    fireEvent.click(screen.getByRole("button", { name: "Ver checklist" }));
    fireEvent.click(screen.getByRole("button", { name: "Selecionar porta para fotografar; estado pendente" }));
    expect(await screen.findByRole("button", { name: "Fotografar porta" })).toBeDefined();
    expect(resposta.textContent).toBe(textoAntes);
    expect(resposta.textContent).not.toContain("Próximo:");
  });

  it("abre checklist sob demanda, seleciona alvo e devolve foco à captura", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue({
      ...vistoria([imagem(100, "CONCLUIDA"), imagem(101, "CONCLUIDA"), imagem(102, "CONCLUIDA"), imagem(103, "CONCLUIDA")]),
      ambientes: [{ id: 5, tipo: "SALA", nome: "Sala", ordem: 0, elementosSugeridos: ["PAREDES", "PORTA"] }],
    });
    vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("CONCLUIDA"));
    const view = render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    const abrir = await screen.findByRole("button", { name: "Ver checklist" });
    expect(screen.queryByRole("list", { name: "Itens do checklist do ambiente" })).toBeNull();
    fireEvent.click(abrir);
    const dialog = screen.getByRole("dialog", { name: "Checklist da Sala" });
    expect(within(dialog).getByRole("button", { name: "Voltar à captura" })).toBe(document.activeElement);
    fireEvent.click(within(dialog).getByRole("button", { name: "Selecionar porta para fotografar; estado pendente" }));
    expect(await screen.findByRole("button", { name: "Fotografar porta" })).toBeDefined();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(abrir);
    fireEvent.click(abrir);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(abrir);
    view.unmount();
  });

  it("fecha o checklist ao trocar de ambiente sem reutilizar o acionador antigo", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue({ ...vistoria(), ambientes: [{ id: 5, tipo: "SALA", nome: "Sala", ordem: 0, elementosSugeridos: ["PORTA"] }] });
    const view = render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    fireEvent.click(await screen.findByRole("button", { name: "Ver checklist" }));
    vi.mocked(buscarVistoria).mockResolvedValue({ ...vistoria(), ambientes: [{ id: 6, tipo: "COZINHA", nome: "Cozinha", ordem: 0, elementosSugeridos: ["PORTA"] }] });
    view.rerender(<CapturaScreen vistoriaId={10} ambienteId={6} />);
    await waitFor(() => expect(screen.getByText("Cozinha", { exact: true })).toBeDefined());
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  beforeEach(() => {
    push.mockReset();
    vi.mocked(buscarVistoria).mockReset().mockResolvedValue(vistoria());
    vi.mocked(enviarImagem).mockReset();
    vi.mocked(dispensarElementos).mockReset();
    vi.mocked(removerImagem).mockReset();
    vi.mocked(buscarAnaliseImagem).mockReset().mockResolvedValue(analise("PENDENTE"));
    vi.mocked(buscarAnalisesAmbiente).mockReset();
    // Compatibilidade dos cenários unitários antigos: cada resultado simulado por foto
    // é empacotado no contrato de lote. O teste específico acima verifica o transporte.
    vi.mocked(buscarAnalisesAmbiente).mockImplementation(async (vistoriaId, ambienteId) => {
      const atual = await buscarVistoria(vistoriaId);
      return Promise.all(atual.imagens.filter((foto) => foto.ambienteId === ambienteId)
        .map(async (foto) => ({ imagemId: foto.id, analise: await buscarAnaliseImagem(vistoriaId, foto.id) })));
    });
    vi.mocked(buscarEvidenciaUrl).mockReset().mockResolvedValue("blob:foto");
  });

  it("consulta duas fotos em um único pedido por ambiente", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100), imagem(101, "PROCESSANDO", "DETALHE")]));
    vi.mocked(buscarAnalisesAmbiente).mockResolvedValue([
      { imagemId: 100, analise: analise("CONCLUIDA") },
      { imagemId: 101, analise: analise("FALHOU") },
    ]);
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    await waitFor(() => expect(buscarAnalisesAmbiente).toHaveBeenCalledWith(10, 5));
    await screen.findByTestId("resposta-100");
    expect(buscarAnalisesAmbiente).toHaveBeenCalledTimes(1);
    expect(buscarAnaliseImagem).not.toHaveBeenCalled();
  });

  it("mostra as fotos na ordem de envio mesmo quando o servidor as devolve fora de ordem", async () => {
    // O banco não garante ordem sem ORDER BY: em produção a foto 2 chegou como "Foto 1".
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(102), imagem(100), imagem(101)]));
    vi.mocked(buscarAnalisesAmbiente).mockResolvedValue([
      { imagemId: 100, analise: analise("CONCLUIDA") },
      { imagemId: 101, analise: analise("CONCLUIDA") },
      { imagemId: 102, analise: analise("CONCLUIDA") },
    ]);
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    await screen.findByTestId("resposta-102");

    const ordem = screen.getAllByTestId(/^resposta-/).map((el) => el.getAttribute("data-testid"));
    expect(ordem).toEqual(["resposta-100", "resposta-101", "resposta-102"]);
  });

  it("não sobrepõe consultas e aumenta o intervalo quando a análise continua pendente", async () => {
    let concluirPrimeira!: (lote: { imagemId: number; analise: ImagemAnaliseResponse }[]) => void;
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100)]));
    vi.mocked(buscarAnalisesAmbiente)
      .mockImplementationOnce(() => new Promise((resolve) => { concluirPrimeira = resolve; }))
      .mockResolvedValue([{ imagemId: 100, analise: analise("PENDENTE") }]);
    const view = render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    await waitFor(() => expect(buscarAnalisesAmbiente).toHaveBeenCalledTimes(1));
    vi.useFakeTimers();
    try {
      await act(async () => { await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 3); });
      expect(buscarAnalisesAmbiente).toHaveBeenCalledTimes(1);
      await act(async () => { concluirPrimeira([{ imagemId: 100, analise: analise("PENDENTE") }]); });
      await act(async () => { await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS); });
      expect(buscarAnalisesAmbiente).toHaveBeenCalledTimes(2);
      await act(async () => { await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS); });
      expect(buscarAnalisesAmbiente).toHaveBeenCalledTimes(2);
      await act(async () => { await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS); });
      expect(buscarAnalisesAmbiente).toHaveBeenCalledTimes(3);
    } finally {
      view.unmount();
      vi.useRealTimers();
    }
  });

  it("agrega duas análises em andamento sem duas respostas repetidas", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100), imagem(101, "PROCESSANDO", "DETALHE")]));
    vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("PROCESSANDO"));
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

    expect(await screen.findByText("Analisando 2 fotos, pode continuar.")).toBeDefined();
    expect(screen.queryByTestId("resposta-100")).toBeNull();
    expect(screen.queryByTestId("resposta-101")).toBeNull();
    expect(within(screen.getByTestId("foto-100")).getByRole("status").textContent).toMatch(/Análise pendente|Processando análise/);
  });

  it("mantém estado acessível com selo compacto sobre a foto", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100, "CONCLUIDA")]));
    vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("CONCLUIDA"));
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    const foto = await screen.findByTestId("foto-100");
    expect((await within(foto).findByTestId("selo-100")).querySelector("svg.lucide-check")).not.toBeNull();
    expect(within(foto).getByRole("status").textContent).toBe("Análise concluída");
  });

  it("oferece câmera e galeria como entradas separadas, sem forçar câmera na galeria", async () => {
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    await screen.findByText(/Comece pela visão geral/);

    expect(screen.getByRole("button", { name: "Escolher da galeria" })).toBeDefined();
    expect(document.querySelector('input[data-testid="camera-input"]')?.getAttribute("capture")).toBe("environment");
    expect(document.querySelector('input[data-testid="gallery-input"]')?.hasAttribute("capture")).toBe(false);
  });

  it("reconstitui no reload as fotos por ID e usa apenas achado confiável da análise real", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100, "CONCLUIDA"), imagem(101, "FALHOU")]));
    vi.mocked(buscarAnaliseImagem).mockImplementation(async (_v, id) => id === 100 ? analise("CONCLUIDA", [achado]) : analise("FALHOU"));

    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

    expect(await within(await screen.findByTestId("foto-100")).findByText("Análise concluída")).toBeDefined();
    expect(await within(screen.getByTestId("foto-101")).findByText("Análise falhou")).toBeDefined();

    fireEvent.click(await screen.findByRole("button", { name: "Ir para os detalhes" }));

    expect(await screen.findByText(TEXTOS_FOTO.detalheAchado)).toBeDefined();
    expect(screen.getByRole("button", { name: "Fotografar ponto indicado" })).toBeDefined();
  });

  it("mantém a captura liberada e atualiza a orientação quando a análise termina depois", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100)]));
    vi.mocked(buscarAnaliseImagem).mockResolvedValueOnce(analise("PROCESSANDO")).mockResolvedValue(analise("CONCLUIDA", [achado]));
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

    expect(await within(await screen.findByTestId("foto-100")).findByText("Processando análise")).toBeDefined();
    expect((screen.getByRole("button", { name: "Continuar fotografando" }) as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(await screen.findByRole("button", { name: "Ir para os detalhes" }, { timeout: POLL_INTERVAL_MS + 1500 }));
    expect(await screen.findByText(TEXTOS_FOTO.detalheAchado)).toBeDefined();
  });

  it("não transforma baixa confiança ou mensagem vazia em orientação personalizada", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100, "CONCLUIDA")]));
    vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("CONCLUIDA", [
      { ...achado, confianca: "BAIXA" }, { ...achado, indice: 1, mensagemGuiada: "   " },
    ]));
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

    fireEvent.click(await screen.findByRole("button", { name: "Ir para os detalhes" }));

    expect(await screen.findByText(TEXTOS_FOTO.detalheAchado)).toBeDefined();
    expect(screen.getByText("Análise concluída")).toBeDefined();
    expect(screen.queryByText(achado.mensagemGuiada!)).toBeNull();
  });

  it("orienta refazer foto insuficiente em vez de pedir detalhes genéricos", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100, "CONCLUIDA")]));
    vi.mocked(buscarAnaliseImagem).mockResolvedValue({
      ...analise("CONCLUIDA"),
      qualidade: "INSUFICIENTE",
      orientacaoNovaCaptura: "Refaça a visão geral com iluminação uniforme.",
    } as ImagemAnaliseResponse);
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

    expect(await screen.findByText(TEXTOS_FOTO.novaVisaoGeral)).toBeDefined();
    expect(screen.queryByText(/Agora fotografe os detalhes/)).toBeNull();
    expect(screen.getByRole("button", { name: /Refazer visão geral/ })).toBeDefined();
    vi.mocked(enviarImagem).mockResolvedValue(vistoria([imagem(100, "CONCLUIDA"), imagem(101, "PENDENTE")]));
    await selecionarFoto();
    expect(enviarImagem).toHaveBeenCalledWith(10, 5, "VISAO_GERAL", expect.any(File));
  });

  it("usa o maior ID de visão geral após reload mesmo quando a API devolve fotos fora de ordem", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(102, "CONCLUIDA"), imagem(101, "CONCLUIDA")]));
    vi.mocked(buscarAnaliseImagem).mockImplementation(async (_v, id) => id === 101
      ? { ...analise("CONCLUIDA"), qualidade: "INSUFICIENTE", orientacaoNovaCaptura: "Refaça a visão geral." }
      : { ...analise("CONCLUIDA"), qualidade: "SUFICIENTE", orientacaoNovaCaptura: null });
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    await waitFor(() => expect(buscarAnaliseImagem).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByRole("button", { name: "Tirar visão geral (3 de 4)" })).toBeDefined());
    expect(screen.queryByRole("button", { name: "Refazer visão geral" })).toBeNull();
    expect(screen.queryByText("Refaça a visão geral.")).toBeNull();
  });

  it("mostra erro recuperável de consulta sem inventar conclusão", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100)]));
    vi.mocked(buscarAnaliseImagem).mockRejectedValue(new Error("rede"));
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

    expect(await within(await screen.findByTestId("foto-100")).findByText("Não foi possível consultar a análise")).toBeDefined();
    expect(screen.getByRole("button", { name: /Tentar consultar novamente/ })).toBeDefined();
    expect((screen.getByRole("button", { name: "Continuar fotografando" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("marca demora como timeout, permite nova consulta e não bloqueia fotos", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100)]));
    vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("PENDENTE"));
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

    expect(await screen.findByTestId("foto-100")).toBeDefined();
    await waitFor(() => expect(screen.getByText("Análise demorando mais que o esperado")).toBeDefined(), { timeout: POLL_TIMEOUT_MS + 1500 });
    expect(screen.getByRole("button", { name: /Tentar consultar novamente/ })).toBeDefined();
    expect((screen.getByRole("button", { name: "Continuar fotografando" }) as HTMLButtonElement).disabled).toBe(false);
  }, POLL_TIMEOUT_MS + 4000);

  it("responde por foto sem transformar resumo livre em diagnóstico", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100, "CONCLUIDA"), imagem(101, "PROCESSANDO", "DETALHE")]));
    vi.mocked(buscarAnaliseImagem).mockImplementation(async (_v, id) => id === 100
      ? { ...analise("CONCLUIDA"), resumoGeral: "Parede e piso visíveis, sem manchas.", qualidade: "SUFICIENTE" }
      : analise("PROCESSANDO"));
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

    await waitFor(() => expect(screen.getByTestId("resposta-100").textContent)
      .toBe(textoSemAchados(100)));
    expect(screen.queryByTestId("resposta-101")).toBeNull();
    expect(screen.getByText("Analisando 1 foto, pode continuar.")).toBeDefined();
  });

  it("mostra a foto escolhida e responde antes de a API confirmar o envio", async () => {
    const original = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
    Object.defineProperty(URL, "createObjectURL", { configurable: true, writable: true, value: vi.fn(() => "blob:local-nova") });
    try {
      vi.mocked(enviarImagem).mockImplementationOnce(() => new Promise(() => {}));
      render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
      await screen.findByText(/Comece pela visão geral/);

      await selecionarFoto();

      expect((await screen.findByRole("img", { name: "Foto sendo enviada" })).getAttribute("src")).toBe("blob:local-nova");
      expect(screen.getByText("Recebi a foto. Estou enviando…")).toBeDefined();
    } finally {
      if (original) Object.defineProperty(URL, "createObjectURL", original);
    }
  });

  it("resposta nova que não cabe na tela aparece pelo começo, não cortada pelo fim", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100, "FALHOU")]));
    vi.mocked(buscarAnaliseImagem).mockResolvedValueOnce(analise("FALHOU"))
      .mockResolvedValue({ ...analise("CONCLUIDA"), resumoGeral: "Agora deu para ver a parede inteira." });
    vi.mocked(reanalisarImagem).mockResolvedValue(analise("PENDENTE"));
    const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetTop");
    Object.defineProperty(HTMLElement.prototype, "offsetTop", {
      configurable: true,
      get() { return (this as HTMLElement).dataset?.testid?.startsWith("resposta-") ? 300 : 0; },
    });
    try {
      const { container } = render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
      await waitFor(() => expect(buscarAnaliseImagem).toHaveBeenCalledTimes(1));
      const chat = container.querySelector<HTMLElement>(".chat")!;
      let scrollTop = 0;
      Object.defineProperty(chat, "scrollHeight", { configurable: true, get: () => 900 });
      Object.defineProperty(chat, "clientHeight", { configurable: true, get: () => 400 });
      Object.defineProperty(chat, "scrollTop", { configurable: true, get: () => scrollTop, set: (valor: number) => { scrollTop = valor; } });

      fireEvent.click(await screen.findByRole("button", { name: "Tentar analisar de novo" }));
      await waitFor(() => expect(screen.getByTestId("resposta-100").textContent).toBe(textoSemAchados(100)));

      await waitFor(() => expect(scrollTop).toBe(292)); // 8 px de respiro acima da resposta
      expect(screen.queryByRole("button", { name: /Novas mensagens/ })).toBeNull();
    } finally {
      if (original) Object.defineProperty(HTMLElement.prototype, "offsetTop", original);
    }
  });

  it("abrir a tela com respostas antigas segue acompanhando o fim da conversa", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100, "CONCLUIDA")]));
    vi.mocked(buscarAnaliseImagem).mockResolvedValue({ ...analise("CONCLUIDA"), qualidade: "SUFICIENTE" });
    // Geometria instalada antes da renderização: a abertura já acontece com a resposta "longa".
    const nomes = ["offsetTop", "scrollHeight", "clientHeight", "scrollTop"] as const;
    const originais = nomes.map((nome) => [nome, Object.getOwnPropertyDescriptor(HTMLElement.prototype, nome)] as const);
    const rolagem = new WeakMap<HTMLElement, number>();
    const ehChat = (el: HTMLElement) => el.classList?.contains("chat");
    Object.defineProperty(HTMLElement.prototype, "offsetTop", { configurable: true,
      get() { return (this as HTMLElement).dataset?.testid?.startsWith("resposta-") ? 300 : 0; } });
    Object.defineProperty(HTMLElement.prototype, "scrollHeight", { configurable: true,
      get() { return ehChat(this as HTMLElement) ? 900 : 0; } });
    Object.defineProperty(HTMLElement.prototype, "clientHeight", { configurable: true,
      get() { return ehChat(this as HTMLElement) ? 400 : 0; } });
    Object.defineProperty(HTMLElement.prototype, "scrollTop", { configurable: true,
      get() { return rolagem.get(this as HTMLElement) ?? 0; },
      set(valor: number) { rolagem.set(this as HTMLElement, valor); } });
    try {
      const { container } = render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
      await screen.findByTestId("resposta-100");
      await waitFor(() => expect(buscarAnaliseImagem).toHaveBeenCalled());
      const chat = container.querySelector<HTMLElement>(".chat")!;

      fireEvent.load(await screen.findByRole("img", { name: /Foto 1/ })); // conteúdo cresceu depois de abrir

      expect(chat.scrollTop).toBe(900);
    } finally {
      for (const [nome, descritor] of originais) {
        if (descritor) Object.defineProperty(HTMLElement.prototype, nome, descritor);
        else delete (HTMLElement.prototype as unknown as Record<string, unknown>)[nome];
      }
    }
  });

  it("pede nova análise de uma foto que falhou e volta a consultar até concluir", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100, "FALHOU")]));
    vi.mocked(buscarAnaliseImagem).mockResolvedValueOnce(analise("FALHOU"))
      .mockResolvedValue({ ...analise("CONCLUIDA"), resumoGeral: "Agora deu para ver a parede inteira." });
    vi.mocked(reanalisarImagem).mockResolvedValue(analise("PENDENTE"));
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

    // A primeira resposta do mock pertence à consulta anterior ao retry.
    // O botão já existe pelo DTO da foto, antes de o efeito disparar esse GET.
    await waitFor(() => expect(buscarAnaliseImagem).toHaveBeenCalledTimes(1));
    fireEvent.click(await screen.findByRole("button", { name: "Tentar analisar de novo" }));

    await waitFor(() => expect(reanalisarImagem).toHaveBeenCalledWith(10, 100));
    await waitFor(() => expect(screen.getByTestId("resposta-100").textContent)
      .toBe(textoSemAchados(100)));
    expect(buscarAnaliseImagem).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("button", { name: "Tentar analisar de novo" })).toBeNull();
  });

  it("ignora consulta antiga que termina depois do retry no mesmo lote de renderização", async () => {
    let concluirConsulta!: (value: ImagemAnaliseResponse) => void;
    let concluirRetry!: (value: ImagemAnaliseResponse) => void;
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100, "FALHOU")]));
    vi.mocked(buscarAnaliseImagem)
      .mockImplementationOnce(() => new Promise((resolve) => { concluirConsulta = resolve; }))
      .mockResolvedValue(analise("CONCLUIDA"));
    vi.mocked(reanalisarImagem).mockImplementationOnce(() => new Promise((resolve) => { concluirRetry = resolve; }));
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    await waitFor(() => expect(buscarAnaliseImagem).toHaveBeenCalledTimes(1));

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Tentar analisar de novo" }));
      concluirRetry(analise("PENDENTE"));
      concluirConsulta(analise("FALHOU"));
    });

    await waitFor(() => expect(screen.getByTestId("resposta-100").textContent)
      .toBe(textoSemAchados(100)));
    expect(buscarAnaliseImagem).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("button", { name: "Tentar analisar de novo" })).toBeNull();
  });

  it("esconde o botão de tentar de novo e destaca o botão de remover quando atinge o limite de 3 reanálises", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100, "FALHOU")]));
    vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("FALHOU"));
    vi.mocked(reanalisarImagem).mockRejectedValue(
      new ApiError({
        type: "urn:vistoria:problem:analysis-retry-limit",
        title: "Limite de reanálises excedido",
        detail: "Esta foto já foi analisada de novo 3 vezes. Remova e tire outra.",
        status: 409,
      })
    );
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

    const retryBtn = await screen.findByRole("button", { name: "Tentar analisar de novo" });
    fireEvent.click(retryBtn);

    await waitFor(() => expect(screen.queryByRole("button", { name: "Tentar analisar de novo" })).toBeNull());
    expect(screen.getByText("Esta foto já foi analisada de novo 3 vezes. Remova e tire outra.")).toBeDefined();

    const removerBtn = await within(screen.getByTestId("foto-100")).findByRole("button", { name: "Remover foto" });
    expect(removerBtn.className).toContain("button--primary");
  });

  it("remove uma foto depois de confirmar e tira ela da conversa", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100, "CONCLUIDA"), imagem(101, "CONCLUIDA")]));
    vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("CONCLUIDA"));
    vi.mocked(removerImagem).mockResolvedValue(undefined);
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

    const card100 = await screen.findByTestId("foto-100");
    await within(card100).findByText("Análise concluída");
    abrirRemocao(card100);
    fireEvent.click(within(screen.getByRole("dialog", { name: "Remover foto?" })).getByRole("button", { name: "Remover foto" }));

    await waitFor(() => expect(screen.queryByTestId("foto-100")).toBeNull());
    expect(removerImagem).toHaveBeenCalledWith(10, 100);
    expect(screen.getByTestId("foto-101")).toBeDefined();
  });

  it("não remove a foto antes da confirmação na folha", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100, "CONCLUIDA")]));
    vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("CONCLUIDA"));
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    const card100 = await screen.findByTestId("foto-100");
    await within(card100).findByText("Análise concluída");
    abrirRemocao(card100);
    const dialog = screen.getByRole("dialog", { name: "Remover foto?" });
    expect(removerImagem).not.toHaveBeenCalled();
    expect(within(dialog).getByRole("button", { name: "Voltar" })).toBe(document.activeElement);
  });

  it("mantém a foto quando a pessoa cancela a remoção", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100, "CONCLUIDA")]));
    vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("CONCLUIDA"));
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

    const card100 = await screen.findByTestId("foto-100");
    await within(card100).findByText("Análise concluída");
    abrirRemocao(card100);
    fireEvent.click(within(screen.getByRole("dialog", { name: "Remover foto?" })).getByRole("button", { name: "Voltar" }));

    expect(removerImagem).not.toHaveBeenCalled();
    expect(screen.getByTestId("foto-100")).toBeDefined();
  });

  it("orienta os detalhes com o checklist do tipo do ambiente", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue({ ...vistoria([imagem(100, "CONCLUIDA")]),
      ambientes: [{ id: 5, tipo: "BANHEIRO", nome: "Banheiro", ordem: 0 }] });
    vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("CONCLUIDA"));
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

    fireEvent.click(await screen.findByRole("button", { name: "Ir para os detalhes" }));

    expect(await screen.findByText(
      "Agora fotografe os detalhes do banheiro: box e vedação, ralo e caimento do piso, rejunte e revestimento, louças e metais, bancada e cuba, teto e porta.",
    )).toBeDefined();
  });

  it("chama a pessoa pelo primeiro nome na abertura da captura", async () => {
    window.localStorage.setItem("vistoria.session", JSON.stringify({
      token: "t", tipo: "Bearer", usuarioId: 1, nome: "Maria da Silva", perfil: "ROLE_CLIENTE",
    }));
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

    expect(await screen.findByText(/^Maria, vamos fotografar a sala\. Comece pela visão geral/)).toBeDefined();
  });

  it("só mostra foto enviada após o retorno conter seu ID e mantém a captura opcional durante a análise", async () => {
    vi.mocked(enviarImagem).mockResolvedValue(vistoria([imagem(100)]));
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    await screen.findByText(/Comece pela visão geral/);

    await selecionarFoto();

    expect(await screen.findByTestId("foto-100")).toBeDefined();
    expect((screen.getByRole("button", { name: "Continuar fotografando" }) as HTMLButtonElement).disabled).toBe(false);
    expect(screen.queryByText(/Análise concluída/)).toBeNull();
  });

  it("não confirma upload que responde sem imagem persistida", async () => {
    vi.mocked(enviarImagem).mockResolvedValue(vistoria());
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    await screen.findByText(/Comece pela visão geral/);

    await selecionarFoto();

    expect(await screen.findByRole("alert")).toBeDefined();
    expect(screen.queryByTestId("foto-100")).toBeNull();
    expect(screen.getByRole("button", { name: /Tirar visão geral/ })).toBeDefined();
  });

  it("após foto de detalhe oferece retorno aos ambientes sem declarar conclusão", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100, "CONCLUIDA"), imagem(101, "PENDENTE", "DETALHE")]));
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

    expect(await screen.findByRole("button", { name: "Voltar aos ambientes" })).toBeDefined();
    expect(screen.queryByRole("button", { name: /Concluir Sala/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Voltar aos ambientes" }));
    expect(push).toHaveBeenCalledWith("/imovel/10/ambientes");
  });

  it("mostra a miniatura autenticada da foto persistida e indica indisponibilidade sem sumir com o status", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100, "CONCLUIDA"), imagem(101, "FALHOU")]));
    vi.mocked(buscarEvidenciaUrl).mockImplementation(async (_v, id) => {
      if (id === 101) throw new Error("conteúdo indisponível");
      return "blob:foto-100";
    });
    vi.mocked(buscarAnaliseImagem).mockImplementation(async (_v, id) => analise(id === 100 ? "CONCLUIDA" : "FALHOU"));

    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

    expect(await within(await screen.findByTestId("foto-100")).findByRole("img", { name: /Foto 1 da sala/ })).toBeDefined();
    expect(within(screen.getByTestId("foto-101")).getByText("Imagem indisponível")).toBeDefined();
    expect(within(screen.getByTestId("foto-101")).getByText("Análise falhou")).toBeDefined();
  });

  it("mantém a última orientação no fim do chat quando a miniatura carrega depois", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100, "CONCLUIDA")]));
    vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("CONCLUIDA", [achado]));
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    const foto = await within(await screen.findByTestId("foto-100")).findByRole("img");
    fireEvent.click(await screen.findByRole("button", { name: "Ir para os detalhes" }));
    await screen.findByText(TEXTOS_FOTO.detalheAchado);
    const chat = foto.closest(".chat") as HTMLDivElement;
    Object.defineProperty(chat, "scrollHeight", { configurable: true, value: 800 });
    chat.scrollTop = 0;

    fireEvent.load(foto);

    expect(chat.scrollTop).toBe(800);
  });

  it.each([
    ["CONCLUIDA", "Análise concluída"],
    ["FALHOU", "Análise falhou"],
  ] as const)("preserva a análise %s depois do envio de outra foto", async (status, texto) => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100, status)]));
    vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise(status));
    vi.mocked(enviarImagem).mockResolvedValue(vistoria([imagem(100, status), imagem(101, "PENDENTE")]));
    vi.mocked(buscarAnalisesAmbiente).mockImplementation(async () => {
      const ids = vi.mocked(enviarImagem).mock.calls.length ? [100, 101] : [100];
      return Promise.all(ids.map(async (id) => ({ imagemId: id, analise: await buscarAnaliseImagem(10, id) })));
    });
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    await within(await screen.findByTestId("foto-100")).findByText(texto);

    await selecionarFoto();

    await within(await screen.findByTestId("foto-101")).findByText(texto);
    expect(buscarAnalisesAmbiente).toHaveBeenCalledTimes(2);
    expect(within(screen.getByTestId("foto-100")).getByText(texto)).toBeDefined();
  });

  describe("miniaturas", () => {
    const criar = vi.fn();
    const revogar = vi.fn();
    const concluidas = [imagem(100, "CONCLUIDA"), imagem(101, "CONCLUIDA"), imagem(102, "CONCLUIDA")];

    beforeEach(() => {
      criar.mockReset().mockReturnValue("blob:local-103");
      revogar.mockReset();
      Object.defineProperty(URL, "createObjectURL", { configurable: true, writable: true, value: criar });
      Object.defineProperty(URL, "revokeObjectURL", { configurable: true, writable: true, value: revogar });
      vi.mocked(buscarVistoria).mockResolvedValue(vistoria(concluidas));
      vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("CONCLUIDA"));
      vi.mocked(buscarEvidenciaUrl).mockImplementation(async (_v, id) => `blob:servidor-${id}`);
      vi.mocked(enviarImagem).mockResolvedValue(vistoria([...concluidas, imagem(103, "PENDENTE")]));
    });
    afterEach(() => {
      Reflect.deleteProperty(URL, "createObjectURL");
      Reflect.deleteProperty(URL, "revokeObjectURL");
    });

    async function abrirComTresFotos() {
      const view = render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
      for (const id of [100, 101, 102]) {
        await within(await screen.findByTestId(`foto-${id}`)).findByRole("img");
      }
      return view;
    }

    it("não baixa de novo as fotos exibidas e mostra a enviada a partir do arquivo local", async () => {
      await abrirComTresFotos();

      await selecionarFoto();

      const nova = await within(await screen.findByTestId("foto-103")).findByRole("img");
      expect(nova.getAttribute("src")).toBe("blob:local-103");
      expect(criar).toHaveBeenCalledWith(expect.any(File));
      expect(buscarEvidenciaUrl).toHaveBeenCalledTimes(3);
      expect(buscarEvidenciaUrl).not.toHaveBeenCalledWith(10, 103);
    });

    it("só revoga as miniaturas quando a pessoa sai da tela", async () => {
      const { unmount } = await abrirComTresFotos();
      await selecionarFoto();
      await within(await screen.findByTestId("foto-103")).findByRole("img");
      expect(revogar).not.toHaveBeenCalled();

      unmount();

      expect(revogar.mock.calls.map(([url]) => url).sort())
        .toEqual(["blob:local-103", "blob:servidor-100", "blob:servidor-101", "blob:servidor-102"]);
    });
  });

  it("não mostra a conversa do ambiente anterior durante a troca de rota", async () => {
    const comOutroAmbiente = {
      ...vistoria([imagem(100, "CONCLUIDA")]),
      ambientes: [
        { id: 5, tipo: "SALA" as const, nome: "Sala", ordem: 0 },
        { id: 6, tipo: "QUARTO" as const, nome: "Quarto 1", ordem: 1 },
      ],
    };
    vi.mocked(buscarVistoria).mockResolvedValueOnce(comOutroAmbiente)
      .mockImplementationOnce(() => new Promise(() => {}));
    vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("CONCLUIDA", [achado]));
    vi.mocked(buscarAnalisesAmbiente).mockResolvedValue([{ imagemId: 100, analise: analise("CONCLUIDA", [achado]) }]);
    const view = render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    const marcador = "Registre a visão geral do ambiente (2 de 4), mostrando o espaço inteiro.";
    await screen.findByText(marcador);

    view.rerender(<CapturaScreen vistoriaId={10} ambienteId={6} />);

    expect(screen.queryByText(marcador)).toBeNull();
    expect(screen.getByText("Preparando a captura deste ambiente…")).toBeDefined();
  });

  it("não carrega o erro de outro ambiente para a rota seguinte", async () => {
    vi.mocked(buscarVistoria).mockRejectedValueOnce(new Error("rede"))
      .mockImplementationOnce(() => new Promise(() => {}));
    const view = render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    await screen.findByText("Não foi possível carregar este ambiente.");

    view.rerender(<CapturaScreen vistoriaId={10} ambienteId={6} />);

    expect(screen.queryByText("Não foi possível carregar este ambiente.")).toBeNull();
    expect(screen.getByText("Preparando a captura deste ambiente…")).toBeDefined();
  });

  describe("orientação de elementos sugeridos e pendentes (A1)", () => {
    it("depois da visão geral conduz ao primeiro item pendente do checklist, sem cobrir nenhum", async () => {
      const v = {
        ...vistoria([imagem(100, "CONCLUIDA", "VISAO_GERAL")]),
        ambientes: [{ id: 5, tipo: "SALA" as const, nome: "Sala", ordem: 0, elementosSugeridos: ["PISO_RODAPE", "PAREDES", "TETO_FORRO"] }],
      };
      vi.mocked(buscarVistoria).mockResolvedValue(v);
      vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("CONCLUIDA", [], { elementosVisiveis: ["PISO_RODAPE"] }));

      render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

      fireEvent.click(await screen.findByRole("button", { name: "Ir para os detalhes" }));

      expect(await screen.findByText(/^Agora fotografe .*piso/)).toBeDefined();
      expect(screen.getByText("0 de 3 cobertos")).toBeDefined();
    });

    it("informa checklist coberto quando cada item recebeu a sua foto de detalhe", async () => {
      const v = {
        ...vistoria([imagem(100, "CONCLUIDA", "VISAO_GERAL"), imagem(101, "CONCLUIDA", "DETALHE", "PAREDES"), imagem(102, "CONCLUIDA", "DETALHE", "TETO_FORRO")]),
        ambientes: [{ id: 5, tipo: "SALA" as const, nome: "Sala", ordem: 0, elementosSugeridos: ["PAREDES", "TETO_FORRO"] }],
      };
      vi.mocked(buscarVistoria).mockResolvedValue(v);
      vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("CONCLUIDA", [], { elementosVisiveis: ["PAREDES", "TETO_FORRO"] }));

      render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

      expect(await screen.findByText("Checklist coberto. Você pode concluir o ambiente ou registrar mais fotos.")).toBeDefined();
    });

    it("mantém prioridade da orientação de nova captura em foto insuficiente", async () => {
      const v = {
        ...vistoria([imagem(100, "CONCLUIDA", "VISAO_GERAL")]),
        ambientes: [{ id: 5, tipo: "SALA" as const, nome: "Sala", ordem: 0, elementosSugeridos: ["PAREDES", "TETO_FORRO"] }],
      };
      vi.mocked(buscarVistoria).mockResolvedValue(v);
      vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("CONCLUIDA", [], {
        qualidade: "INSUFICIENTE",
        orientacaoNovaCaptura: "Aproxime-se e melhore a iluminação.",
        elementosVisiveis: ["PAREDES"],
      }));

      render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

      expect(await screen.findByText(TEXTOS_FOTO.novaVisaoGeral)).toBeDefined();
      expect(screen.queryByText(/Falta fotografar/)).toBeNull();
    });

    it("mantém texto padrão do checklist quando ambiente não possui elementosSugeridos", async () => {
      const v = {
        ...vistoria([imagem(100, "CONCLUIDA", "VISAO_GERAL")]),
        ambientes: [{ id: 5, tipo: "SALA" as const, nome: "Sala", ordem: 0 }],
      };
      vi.mocked(buscarVistoria).mockResolvedValue(v);
      vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("CONCLUIDA", [], { elementosVisiveis: ["PAREDES"] }));

      render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

      fireEvent.click(await screen.findByRole("button", { name: "Ir para os detalhes" }));

      expect(await screen.findByText(/Agora fotografe os detalhes da sala/)).toBeDefined();
    });
  });

  describe("Substituição de foto insuficiente (C2)", () => {
    it("oferece botão Substituir para foto insuficiente e abre a câmera mantendo a mesma categoria após remover", async () => {
      // A pessoa já escolheu fotografar; a orientação da câmera já foi lida nesta sessão.
      window.sessionStorage.setItem("vistoria:camOk", "1");
      const original = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
      Object.defineProperty(URL, "createObjectURL", { configurable: true, writable: true, value: vi.fn(() => "blob:local-substituta") });
      try {
        vi.mocked(buscarVistoria).mockResolvedValue(
          vistoria([imagem(100, "CONCLUIDA", "DETALHE")])
        );
        vi.mocked(buscarAnaliseImagem).mockResolvedValue(
          analise("CONCLUIDA", [], {
            qualidade: "INSUFICIENTE",
            orientacaoNovaCaptura: "Foto muito escura. Aproxime-se e use mais luz.",
          })
        );
        vi.mocked(removerImagem).mockResolvedValue(undefined);
        vi.mocked(enviarImagem).mockResolvedValue(vistoria([imagem(101, "PENDENTE", "DETALHE")]));

        render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

        const substituirBtn = await within(await screen.findByTestId("foto-100")).findByRole("button", {
          name: /substituir/i,
        });
        expect(substituirBtn).toBeDefined();

        const cameraInput = document.querySelector('input[data-testid="camera-input"]') as HTMLInputElement;
        const clickSpy = vi.spyOn(cameraInput, "click");

        fireEvent.click(substituirBtn);
        fireEvent.click(within(screen.getByRole("dialog", { name: "Substituir foto?" })).getByRole("button", { name: "Substituir foto" }));

        await waitFor(() => expect(removerImagem).toHaveBeenCalledWith(10, 100));
        expect(clickSpy).toHaveBeenCalledTimes(1);

        // Simula a captura na câmera aberta pelo botão substituir
        const file = new File(["nova-foto"], "nova-foto.jpg", { type: "image/jpeg" });
        fireEvent.change(cameraInput, { target: { files: [file] } });

        await waitFor(() => {
          expect(enviarImagem).toHaveBeenCalledWith(10, 5, "DETALHE", expect.any(File));
        });
      } finally {
        if (original) Object.defineProperty(URL, "createObjectURL", original);
      }
    });

    it("não abre a câmera e exibe erro caso a remoção falhe ao substituir", async () => {
      vi.mocked(buscarVistoria).mockResolvedValue(
        vistoria([imagem(100, "CONCLUIDA", "VISAO_GERAL")])
      );
      vi.mocked(buscarAnaliseImagem).mockResolvedValue(
        analise("CONCLUIDA", [], {
          qualidade: "INSUFICIENTE",
          orientacaoNovaCaptura: "Enquadre toda a parede.",
        })
      );
      vi.mocked(removerImagem).mockRejectedValue(
        new ApiError({
          type: "urn:vistoria:problem:internal",
          title: "Erro interno",
          detail: "Falha ao remover a imagem.",
          status: 500,
        })
      );

      render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

      const substituirBtn = await within(await screen.findByTestId("foto-100")).findByRole("button", {
        name: /substituir/i,
      });

      const cameraInput = document.querySelector('input[data-testid="camera-input"]') as HTMLInputElement;
      const clickSpy = vi.spyOn(cameraInput, "click");

      fireEvent.click(substituirBtn);
      fireEvent.click(within(screen.getByRole("dialog", { name: "Substituir foto?" })).getByRole("button", { name: "Substituir foto" }));

      await waitFor(() => expect(removerImagem).toHaveBeenCalledWith(10, 100));
      expect(clickSpy).not.toHaveBeenCalled();
      expect(await screen.findByText("Falha ao remover a imagem.")).toBeDefined();
    });

    it("não remove nem abre a câmera quando a pessoa cancela a confirmação de substituição", async () => {
      vi.mocked(buscarVistoria).mockResolvedValue(
        vistoria([imagem(100, "CONCLUIDA", "VISAO_GERAL")])
      );
      vi.mocked(buscarAnaliseImagem).mockResolvedValue(
        analise("CONCLUIDA", [], {
          qualidade: "INSUFICIENTE",
        })
      );

      render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

      const substituirBtn = await within(await screen.findByTestId("foto-100")).findByRole("button", {
        name: /substituir/i,
      });

      const cameraInput = document.querySelector('input[data-testid="camera-input"]') as HTMLInputElement;
      const clickSpy = vi.spyOn(cameraInput, "click");

      fireEvent.click(substituirBtn);
      fireEvent.click(within(screen.getByRole("dialog", { name: "Substituir foto?" })).getByRole("button", { name: "Voltar" }));

      expect(removerImagem).not.toHaveBeenCalled();
      expect(clickSpy).not.toHaveBeenCalled();
    });

    it("exibe cabecalho com botao voltar e botao tentar novamente ao falhar carregamento", async () => {
      vi.mocked(buscarVistoria).mockRejectedValueOnce(new Error("Erro de rede"));
      render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

      await waitFor(() => {
        expect(screen.getByRole("alert")).toBeDefined();
      });

      const backBtn = screen.getByRole("button", { name: /voltar/i });
      expect(backBtn).toBeDefined();
      fireEvent.click(backBtn);
      expect(push).toHaveBeenCalledWith("/imovel/10/ambientes");

      vi.mocked(buscarVistoria).mockResolvedValueOnce(vistoria());
      const retryBtn = screen.getByRole("button", { name: /tentar novamente/i });
      fireEvent.click(retryBtn);

      await waitFor(() => {
        expect(screen.queryByRole("alert")).toBeNull();
        expect(screen.getByText("Sala")).toBeDefined();
      });
    });

    it("não exibe rótulo citacao nem tarja de proximo passo, mantendo resposta fluida e instrucao", async () => {
      vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100, "CONCLUIDA", "VISAO_GERAL")]));
      vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("CONCLUIDA", [achado]));
      render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

      expect(await screen.findByTestId("resposta-100")).toBeDefined();
      expect(screen.queryByTestId("citacao-100")).toBeNull();
      expect(screen.queryByText("Próximo passo")).toBeNull();
      fireEvent.click(await screen.findByRole("button", { name: "Ir para os detalhes" }));
      expect(await screen.findByText(TEXTOS_FOTO.detalheAchado)).toBeDefined();
    });

    it("mantém a barra de checklist visível mesmo quando há apontamento na foto", async () => {
      vi.mocked(buscarVistoria).mockResolvedValue({
        ...vistoria([imagem(100, "CONCLUIDA", "DETALHE", "PAREDES")]),
        ambientes: [{ id: 5, tipo: "SALA", nome: "Sala", ordem: 0, elementosSugeridos: ["PAREDES", "PISO_RODAPE"] }],
      });
      vi.mocked(buscarAnaliseImagem).mockResolvedValue({
        ...analise("CONCLUIDA", [achado]),
        elementosVisiveis: ["PAREDES"],
      });
      render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

      expect(await screen.findByTestId("room-checklist-bar")).toBeDefined();
      fireEvent.click(screen.getByRole("button", { name: "Ver checklist" }));
      await waitFor(() => {
        expect(screen.getByTestId("chip-PAREDES").getAttribute("data-coberto")).toBe("true");
      });
      expect(screen.getByTestId("chip-PISO_RODAPE").getAttribute("data-coberto")).toBe("false");
    });

    it("habilita botão de concluir ambiente no rodapé quando a cobertura sugerida for completa", async () => {
      vi.mocked(buscarVistoria).mockResolvedValue({
        ...vistoria([imagem(100, "CONCLUIDA", "VISAO_GERAL"), imagem(101, "CONCLUIDA", "DETALHE", "PAREDES")]),
        ambientes: [{ id: 5, tipo: "SALA" as const, nome: "Sala", ordem: 0, elementosSugeridos: ["PAREDES"] }],
      });
      vi.mocked(buscarAnaliseImagem).mockImplementation(async (_v, id) => ({
        ...analise("CONCLUIDA"),
        id,
        elementosVisiveis: ["PAREDES"],
      }));
      render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

      expect(await screen.findByRole("button", { name: "Concluir Sala e avançar" })).toBeDefined();
      fireEvent.click(screen.getByRole("button", { name: "Concluir Sala e avançar" }));
      expect(push).toHaveBeenCalledWith("/imovel/10/ambientes");
    });

    it("destaca o próximo elemento pendente no checklist e atualiza o botão contextual de captura", async () => {
      vi.mocked(buscarVistoria).mockResolvedValue({
        ...vistoria([imagem(100, "CONCLUIDA", "VISAO_GERAL"), imagem(101, "CONCLUIDA", "DETALHE", "PAREDES")]),
        ambientes: [{ id: 5, tipo: "SALA", nome: "Sala", ordem: 0, elementosSugeridos: ["PAREDES", "TETO_FORRO", "JANELA_ESQUADRIA"] }],
      });
      vi.mocked(buscarAnaliseImagem).mockResolvedValue({
        ...analise("CONCLUIDA"),
        elementosVisiveis: ["PAREDES"],
      });
      render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

      await screen.findByTestId("room-checklist-bar");
      fireEvent.click(screen.getByRole("button", { name: "Ver checklist" }));
      await waitFor(() => {
        expect(screen.getByTestId("chip-PAREDES").getAttribute("data-coberto")).toBe("true");
      });

      fireEvent.click(screen.getByRole("button", { name: "Voltar à captura" }));
      fireEvent.click(screen.getByRole("button", { name: "Ver checklist" }));

      // TETO_FORRO é o primeiro pendente -> alvo ativo
      const chipTeto = screen.getByTestId("chip-TETO_FORRO");
      expect(chipTeto.getAttribute("data-ativo")).toBe("true");
      expect(screen.getByRole("button", { name: /Fotografar teto/ })).toBeDefined();

      // Clicar em JANELA_ESQUADRIA muda o alvo ativo e o botão
      const chipJanela = screen.getByTestId("chip-JANELA_ESQUADRIA");
      expect(chipJanela.getAttribute("data-ativo")).toBe("false");
      fireEvent.click(chipJanela);

      expect(screen.getByRole("button", { name: /Fotografar janela/ })).toBeDefined();
      expect(screen.queryByRole("dialog")).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Ver checklist" }));
      expect(screen.getByTestId("chip-JANELA_ESQUADRIA").getAttribute("data-ativo")).toBe("true");
      expect(screen.getByTestId("chip-TETO_FORRO").getAttribute("data-ativo")).toBe("false");
    });
  });

  describe("roteiro guiado de captura", () => {
    it("só avança automaticamente aos detalhes depois de quatro visões gerais", async () => {
      vi.mocked(buscarVistoria).mockResolvedValue(vistoria([
        imagem(100, "CONCLUIDA"),
        imagem(101, "CONCLUIDA"),
        imagem(102, "CONCLUIDA"),
        imagem(103, "CONCLUIDA"),
      ]));

      render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

      expect(await screen.findByRole("button", { name: "Tirar fotos de detalhe" })).toBeDefined();
    });

    it("permite pular aos detalhes após a primeira visão geral suficiente e guarda a escolha localmente", async () => {
      const geral = imagem(100, "CONCLUIDA");
      vi.mocked(buscarVistoria).mockResolvedValue({
        ...vistoria([geral]),
        ambientes: [{ id: 5, tipo: "SALA" as const, nome: "Sala", ordem: 0, elementosSugeridos: ["PAREDES"] }],
      });
      vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("CONCLUIDA"));

      render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

      fireEvent.click(await screen.findByRole("button", { name: "Ir para os detalhes" }));

      expect(await screen.findByRole("button", { name: "Fotografar paredes" })).toBeDefined();
      expect(window.localStorage.getItem("vistoria.captura.pulou-detalhes:10:5")).toBe("1");
    });

    it("envia o elemento alvo somente para uma foto de detalhe escolhida sozinha", async () => {
      const geral = imagem(100, "CONCLUIDA");
      const ambientes = [{ id: 5, tipo: "SALA" as const, nome: "Sala", ordem: 0, elementosSugeridos: ["PAREDES"] }];
      const resposta = {
        ...vistoria([geral, imagem(101, "PENDENTE", "DETALHE", "PAREDES")]),
        ambientes,
      };
      vi.mocked(buscarVistoria).mockResolvedValue({ ...vistoria([geral]), ambientes });
      vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("CONCLUIDA"));
      vi.mocked(enviarImagem).mockResolvedValue(resposta);
      render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

      fireEvent.click(await screen.findByRole("button", { name: "Ir para os detalhes" }));
      const camera = document.querySelector('input[data-testid="camera-input"]') as HTMLInputElement;
      fireEvent.change(camera, { target: { files: [new File(["foto"], "parede.jpg", { type: "image/jpeg" })] } });

      await waitFor(() => {
        expect(enviarImagem).toHaveBeenCalledWith(10, 5, "DETALHE", expect.any(File), "PAREDES");
      });
    });

    it("omite o elemento alvo quando a galeria recebe várias fotos", async () => {
      const geral = imagem(100, "CONCLUIDA");
      const ambientes = [{ id: 5, tipo: "SALA" as const, nome: "Sala", ordem: 0, elementosSugeridos: ["PAREDES"] }];
      const respostaPrimeira = {
        ...vistoria([geral, imagem(101, "PENDENTE", "DETALHE")]),
        ambientes,
      };
      const respostaSegunda = {
        ...respostaPrimeira,
        imagens: [...respostaPrimeira.imagens, imagem(102, "PENDENTE", "DETALHE")],
      };
      vi.mocked(buscarVistoria).mockResolvedValue({ ...vistoria([geral]), ambientes });
      vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("CONCLUIDA"));
      vi.mocked(enviarImagem).mockResolvedValueOnce(respostaPrimeira).mockResolvedValueOnce(respostaSegunda);
      render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

      fireEvent.click(await screen.findByRole("button", { name: "Ir para os detalhes" }));
      const galeria = document.querySelector('input[data-testid="gallery-input"]') as HTMLInputElement;
      fireEvent.change(galeria, {
        target: {
          files: [
            new File(["foto 1"], "parede-1.jpg", { type: "image/jpeg" }),
            new File(["foto 2"], "parede-2.jpg", { type: "image/jpeg" }),
          ],
        },
      });

      await waitFor(() => expect(enviarImagem).toHaveBeenCalledTimes(2));
      expect(vi.mocked(enviarImagem).mock.calls[0]).toEqual([10, 5, "DETALHE", expect.any(File)]);
      expect(vi.mocked(enviarImagem).mock.calls[1]).toEqual([10, 5, "DETALHE", expect.any(File)]);
    });

    it("volta a pedir o elemento quando a única foto que o cobria é removida", async () => {
      const fotos = [
        imagem(100, "CONCLUIDA"),
        imagem(101, "CONCLUIDA"),
        imagem(102, "CONCLUIDA"),
        imagem(103, "CONCLUIDA"),
        imagem(200, "CONCLUIDA", "DETALHE", "PAREDES"),
      ];
      vi.mocked(buscarVistoria).mockResolvedValue({
        ...vistoria(fotos),
        ambientes: [{ id: 5, tipo: "SALA", nome: "Sala", ordem: 0, elementosSugeridos: ["PAREDES"] }],
      });
      vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("CONCLUIDA", [], { elementosVisiveis: ["PAREDES"] }));
      vi.mocked(removerImagem).mockResolvedValue(undefined);
      render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

      expect(await screen.findByRole("button", { name: "Concluir Sala e avançar" })).toBeDefined();
      expect(screen.getByTestId("resposta-200").textContent).toContain("Marquei paredes no checklist.");
      abrirRemocao(screen.getByTestId("foto-200"));
      fireEvent.click(within(screen.getByRole("dialog", { name: "Remover foto?" })).getByRole("button", { name: "Remover foto" }));

      expect(await screen.findByRole("button", { name: "Fotografar paredes" })).toBeDefined();
    });

    it("persiste a dispensa e atualiza o roteiro com a resposta da API", async () => {
      const gerais = [
        imagem(100, "CONCLUIDA"),
        imagem(101, "CONCLUIDA"),
        imagem(102, "CONCLUIDA"),
        imagem(103, "CONCLUIDA"),
      ];
      const inicial = {
        ...vistoria(gerais),
        ambientes: [{ id: 5, tipo: "SALA" as const, nome: "Sala", ordem: 0, elementosSugeridos: ["PORTA"] }],
      };
      const dispensada = {
        ...inicial,
        ambientes: [{ ...inicial.ambientes[0], elementosDispensados: ["PORTA"] }],
      };
      vi.mocked(buscarVistoria).mockResolvedValue(inicial);
      vi.mocked(dispensarElementos).mockResolvedValue(dispensada);
      render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

      fireEvent.click(await screen.findByRole("button", { name: "Ver checklist" }));
      fireEvent.click(await screen.findByRole("button", { name: "Marcar porta como não tem aqui" }));

      await waitFor(() => expect(dispensarElementos).toHaveBeenCalledWith(10, 5, ["PORTA"]));
      expect(screen.getByTestId("chip-PORTA").getAttribute("data-estado")).toBe("dispensado");
    });
  });

  describe("ações compactas e anúncio acessível (AC-04/AC-20)", () => {
    it("foto insuficiente expõe Substituir como ação direta e guarda Remover no menu Mais ações", async () => {
      vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100, "CONCLUIDA")]));
      vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("CONCLUIDA", [], { qualidade: "INSUFICIENTE" }));
      vi.mocked(removerImagem).mockResolvedValue(undefined);
      render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

      const card = await screen.findByTestId("foto-100");
      expect(await within(card).findByRole("button", { name: "Substituir foto" })).toBeDefined();
      expect(within(card).queryByRole("button", { name: "Remover foto" })).toBeNull();

      fireEvent.click(within(card).getByRole("button", { name: /^Mais ações da foto \d+$/ }));
      fireEvent.click(within(card).getByRole("button", { name: "Remover foto" }));

      expect(await screen.findByRole("dialog", { name: "Remover foto?" })).toBeDefined();
      expect(removerImagem).not.toHaveBeenCalled();
    });

    it("foto concluída sem pendências não prioriza Remover: a ação fica recolhida em Mais ações", async () => {
      vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100, "CONCLUIDA")]));
      vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("CONCLUIDA"));
      render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

      const card = await screen.findByTestId("foto-100");
      await within(card).findByText("Análise concluída");
      expect(within(card).queryByRole("button", { name: "Remover foto" })).toBeNull();
      fireEvent.click(within(card).getByRole("button", { name: /^Mais ações da foto \d+$/ }));
      expect(within(card).getByRole("button", { name: "Remover foto" })).toBeDefined();
    });

    it("foto com falha expõe Tentar analisar de novo e guarda Remover no menu", async () => {
      vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100, "FALHOU")]));
      vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("FALHOU"));
      render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

      const card = await screen.findByTestId("foto-100");
      expect(await within(card).findByRole("button", { name: "Tentar analisar de novo" })).toBeDefined();
      expect(within(card).queryByRole("button", { name: "Remover foto" })).toBeNull();

      fireEvent.click(within(card).getByRole("button", { name: /^Mais ações da foto \d+$/ }));
      expect(within(card).getByRole("button", { name: "Remover foto" })).toBeDefined();
    });

    it("menu Mais ações fecha com Escape devolvendo o foco ao botão", async () => {
      vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100, "FALHOU")]));
      vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("FALHOU"));
      render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

      const card = await screen.findByTestId("foto-100");
      const gatilho = await within(card).findByRole("button", { name: /^Mais ações da foto \d+$/ });
      expect(gatilho.getAttribute("aria-haspopup")).toBeNull();
      fireEvent.click(gatilho);
      const painel = within(card).getByRole("group", { name: "Ações da foto 1" });
      expect(gatilho.getAttribute("aria-expanded")).toBe("true");
      expect(gatilho.getAttribute("aria-controls")).toBe(painel.id);
      expect(within(card).queryByRole("menu")).toBeNull();

      fireEvent.keyDown(within(painel).getByRole("button", { name: "Remover foto" }), { key: "Escape" });

      expect(within(card).queryByRole("group", { name: "Ações da foto 1" })).toBeNull();
      expect(gatilho.getAttribute("aria-expanded")).toBe("false");
      expect(document.activeElement).toBe(gatilho);
    });

    it("anuncia apenas a fala mais recente e mantém o andamento da análise em estado separado", async () => {
      vi.mocked(buscarVistoria).mockResolvedValue(vistoria([imagem(100)]));
      render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

      const card = await screen.findByTestId("foto-100");
      expect(card.closest(".chat")!.getAttribute("aria-live")).toBeNull();
      const instrucao = screen.getByText(/Aguarde o resultado para saber se precisa repetir/);
      expect(instrucao.getAttribute("aria-live")).toBe("polite");
      expect(screen.getByText("Analisando 1 foto, pode continuar.").getAttribute("role")).toBe("status");
    });
  });
});

describe("CapturaScreen — câmera só ao fotografar (U02)", () => {
  let clicados: HTMLInputElement[];
  beforeEach(() => {
    window.sessionStorage.clear();
    clicados = [];
    vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(function (this: HTMLInputElement) {
      clicados.push(this);
    });
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria());
    vi.mocked(buscarAnalisesAmbiente).mockResolvedValue([]);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("abrir a captura não mostra aviso de câmera nem aciona o input", async () => {
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    await screen.findByTestId("btn-captura-primario");
    expect(screen.queryByRole("dialog", { name: "Antes de abrir a câmera" })).toBeNull();
    expect(clicados).toHaveLength(0);
  });

  it("galeria abre sem aviso", async () => {
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    fireEvent.click(await screen.findByRole("button", { name: "Escolher da galeria" }));
    expect(clicados.map((i) => i.dataset.testid)).toEqual(["gallery-input"]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("fotografar explica a orientação e só então abre a câmera, sem prometer permissão do sistema", async () => {
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    fireEvent.click(await screen.findByTestId("btn-captura-primario"));
    const aviso = screen.getByRole("dialog", { name: "Antes de abrir a câmera" });
    expect(clicados).toHaveLength(0);
    expect(aviso.textContent).toMatch(/navegador ou o sistema pode pedir/i);
    fireEvent.click(within(aviso).getByRole("button", { name: "Continuar para a câmera" }));
    expect(clicados.map((i) => i.dataset.testid)).toEqual(["camera-input"]);
    expect(screen.queryByRole("dialog")).toBeNull();
    // A orientação já foi lida: o próximo toque abre direto.
    fireEvent.click(screen.getByTestId("btn-captura-primario"));
    expect(clicados).toHaveLength(2);
  });

  it("recusar o aviso conserva a tela, devolve o foco e deixa a galeria disponível", async () => {
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    const primario = await screen.findByTestId("btn-captura-primario");
    primario.focus();
    fireEvent.click(primario);
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Agora não" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(clicados).toHaveLength(0);
    expect(document.activeElement).toBe(primario);
    fireEvent.click(screen.getByRole("button", { name: "Escolher da galeria" }));
    expect(clicados.map((i) => i.dataset.testid)).toEqual(["gallery-input"]);
  });
});

describe("CapturaScreen — jornada por estado (T14)", () => {
  beforeEach(() => {
    replace.mockReset();
    vi.mocked(buscarAnalisesAmbiente).mockResolvedValue([]);
    vi.mocked(buscarAnaliseImagem).mockResolvedValue(analise("PENDENTE"));
  });

  it("vistoria formalizada abre a leitura do relatório em vez da captura", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue({ ...vistoria(), status: "RELATORIO_DISPONIVEL" });
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/imovel/10/relatorio"));
    expect(screen.queryByTestId("btn-captura-primario")).toBeNull();
  });

  it("envio com resultado incerto não reenvia sozinho e reconcilia com o servidor", async () => {
    const recebida = imagem(100, "PENDENTE");
    vi.mocked(buscarVistoria).mockReset();
    vi.mocked(buscarVistoria).mockResolvedValueOnce(vistoria()).mockResolvedValue(vistoria([recebida]));
    vi.mocked(enviarImagem).mockRejectedValue(new ApiError({
      type: "urn:vistoria:problem:timeout", title: "Tempo limite esgotado", status: 504, detail: "A conexão demorou muito.",
    }));
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    await screen.findByTestId("btn-captura-primario");
    await selecionarFoto();
    expect(await screen.findByText(/Não deu para confirmar se a foto chegou/)).toBeDefined();
    expect(enviarImagem).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(buscarVistoria).toHaveBeenCalledTimes(2));
    expect(await screen.findByTestId("foto-100")).toBeDefined();
  });
});


const HASH = "a".repeat(64);
const SOLICITACAO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function achadoComReferencia(indice: number, localizacao: string, tipo = "FISSURA_APARENTE"): AchadoAnaliseImagem {
  return {
    indice, tipo, descricao: `Descrição ${indice}`, gravidade: "ALTA", confianca: "ALTA", localizacao,
    mensagemGuiada: null, areaMarcada: { x: 0.2, y: 0.3, largura: 0.2, altura: 0.1 },
    referenciaComplemento: { imagemId: 100, indiceAchado: indice, analiseHash: `${indice}`.repeat(64) },
  };
}

function complementoDto(sobrescrever: Partial<ComplementoFotografico> = {}): ComplementoFotografico {
  return {
    id: "22222222-2222-4222-8222-222222222222", solicitacaoId: "33333333-3333-4333-8333-333333333333",
    imagemDetalheId: 200, ambienteId: 5, origem: { imagemId: 100, indiceAchado: 0, analiseHash: HASH },
    statusAnalise: "CONCLUIDA", resultadoComparacao: "REFORCA_INDICIO", correspondencia: "MESMA_REGIAO",
    qualidade: "SUFICIENTE", indicesAchadosRelacionados: [0], limitacoes: [], dataCriacao: "2026-10-14T10:00:00Z",
    ...sobrescrever,
  };
}

describe("CapturaScreen — foto complementar de um ponto", () => {
  const dois = [achadoComReferencia(0, "Parede da janela"), achadoComReferencia(1, "Canto do teto", "UMIDADE_OU_MOFO_APARENTE")];

  function prepararCenario(opcoes: { capacidade?: boolean; achados?: AchadoAnaliseImagem[]; complementos?: ComplementoFotografico[]; imagens?: ImagemVistoria[] } = {}) {
    const { capacidade = true, achados = dois, complementos = [], imagens = [imagem(100, "CONCLUIDA")] } = opcoes;
    vi.mocked(buscarVistoria).mockResolvedValue({
      ...vistoria(imagens), ambientes: [{ id: 5, tipo: "SALA", nome: "Sala", ordem: 0, elementosSugeridos: ["PAREDES"] }],
    });
    vi.mocked(buscarAnaliseImagem).mockImplementation(async (_vistoria, imagemId) =>
      imagemId === 100 ? analise("CONCLUIDA", achados, { elementosVisiveis: ["PAREDES"] }) : analise("CONCLUIDA"));
    vi.mocked(buscarCapacidadesCaptura).mockReset().mockResolvedValue({ complementoFotografico: capacidade });
    vi.mocked(listarComplementos).mockReset().mockResolvedValue(complementos);
  }

  beforeEach(() => {
    vi.mocked(enviarComplemento).mockReset();
    vi.mocked(buscarComplemento).mockReset();
    vi.mocked(buscarComplementoPorSolicitacao).mockReset().mockResolvedValue(null);
    vi.mocked(reanalisarComplemento).mockReset();
    vi.mocked(dispensarComplemento).mockReset();
    vi.mocked(enviarImagem).mockReset();
    vi.mocked(buscarAnalisesAmbiente).mockImplementation(async (vistoriaId, ambienteId) => {
      const atual = await buscarVistoria(vistoriaId);
      return Promise.all(atual.imagens.filter((foto) => foto.ambienteId === ambienteId)
        .map(async (foto) => ({ imagemId: foto.id, analise: await buscarAnaliseImagem(vistoriaId, foto.id) })));
    });
    vi.mocked(buscarEvidenciaUrl).mockReset().mockResolvedValue("blob:foto");
  });

  afterEach(() => {
    vi.mocked(buscarCapacidadesCaptura).mockReset().mockResolvedValue({ complementoFotografico: false });
    vi.mocked(listarComplementos).mockReset().mockResolvedValue([]);
  });

  function escolherNaGaleriaDoPonto(...arquivos: File[]) {
    fireEvent.change(screen.getByTestId("complemento-gallery-input"), { target: { files: arquivos } });
  }

  it("sem capacidade do servidor não oferece detalhe nem transforma em upload comum", async () => {
    prepararCenario({ capacidade: false });
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    await screen.findByTestId("resposta-100");

    expect(screen.queryByRole("button", { name: /Detalhar/ })).toBeNull();
    expect(screen.queryByText(/Não detalhar agora/)).toBeNull();
  });

  it("lista cada ponto com título e localização; coberto com suspeita continua selecionável", async () => {
    prepararCenario();
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    const card = await screen.findByRole("region", { name: "Detalhar um ponto" });

    expect(within(card).getByText(/Fissura aparente/)).toBeDefined();
    expect(within(card).getByText(/Parede da janela/)).toBeDefined();
    expect(within(card).getByText(/Umidade ou mofo aparente/)).toBeDefined();
    expect(within(card).getByText(/Canto do teto/)).toBeDefined();
    expect(within(card).getAllByRole("button", { name: /Detalhar/ })).toHaveLength(2);
  });

  it("o mesmo ponto visto em duas fotos pergunta só uma vez, na foto mais recente", async () => {
    prepararCenario({ imagens: [imagem(100, "CONCLUIDA"), imagem(101, "CONCLUIDA")] });
    vi.mocked(buscarAnaliseImagem).mockImplementation(async (_vistoria, imagemId) => analise("CONCLUIDA", [{
      ...achadoComReferencia(0, "Parede da janela"),
      referenciaComplemento: { imagemId, indiceAchado: 0, analiseHash: "0".repeat(64) },
    }], { elementosVisiveis: ["PAREDES"] }));
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    await screen.findByTestId("resposta-101");

    const cartoes = await screen.findAllByRole("region", { name: "Detalhar um ponto" });
    expect(cartoes).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: /^Detalhar fissura aparente/ })).toHaveLength(1);
    // O convite fica logo depois da resposta da foto mais recente, não da antiga.
    const resposta101 = screen.getByTestId("resposta-101");
    expect(resposta101.compareDocumentPosition(cartoes[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("escolher o segundo de dois pontos envia só essa referência, com um único arquivo", async () => {
    prepararCenario();
    vi.mocked(enviarComplemento).mockResolvedValue(complementoDto({
      origem: { imagemId: 100, indiceAchado: 1, analiseHash: "1".repeat(64) }, statusAnalise: "PENDENTE", resultadoComparacao: null,
    }));
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    const card = await screen.findByRole("region", { name: "Detalhar um ponto" });

    fireEvent.click(within(card).getByRole("button", { name: /Detalhar umidade ou mofo aparente/i }));
    const sheet = await screen.findByRole("dialog", { name: /Detalhe do ponto/ });
    expect(within(sheet).getAllByText(/Canto do teto/).length).toBeGreaterThan(0);
    const arquivo = new File(["detalhe"], "detalhe.jpg", { type: "image/jpeg" });
    escolherNaGaleriaDoPonto(arquivo);

    await waitFor(() => expect(enviarComplemento).toHaveBeenCalledTimes(1));
    const [vistoriaId, comando, enviado] = vi.mocked(enviarComplemento).mock.calls[0];
    expect(vistoriaId).toBe(10);
    expect(comando).toMatchObject({ ambienteId: 5, version: 1, origem: { imagemId: 100, indiceAchado: 1, analiseHash: "1".repeat(64) } });
    expect(comando.solicitacaoId).toMatch(SOLICITACAO);
    expect(enviado).toBeInstanceOf(Blob);
    expect(enviarImagem).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("dialog", { name: /Detalhe do ponto/ })).toBeNull());
  });

  it("cancelar conserva fotos e etapa e não chama a API", async () => {
    prepararCenario();
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    const rotuloAntes = (await screen.findByTestId("btn-captura-primario")).textContent;
    const card = await screen.findByRole("region", { name: "Detalhar um ponto" });

    fireEvent.click(within(card).getAllByRole("button", { name: /Detalhar/ })[0]);
    fireEvent.click(within(await screen.findByRole("dialog", { name: /Detalhe do ponto/ })).getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(enviarComplemento).not.toHaveBeenCalled();
    expect(screen.getByTestId("btn-captura-primario").textContent).toBe(rotuloAntes);
    expect(screen.getByTestId("foto-100")).toBeDefined();
  });

  it("galeria com duas fotos é rejeitada sem chamar a API", async () => {
    prepararCenario();
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    const card = await screen.findByRole("region", { name: "Detalhar um ponto" });
    fireEvent.click(within(card).getAllByRole("button", { name: /Detalhar/ })[0]);
    await screen.findByRole("dialog", { name: /Detalhe do ponto/ });

    escolherNaGaleriaDoPonto(new File(["a"], "a.jpg", { type: "image/jpeg" }), new File(["b"], "b.jpg", { type: "image/jpeg" }));

    expect(await screen.findByText("Uma foto por ponto")).toBeDefined();
    expect(enviarComplemento).not.toHaveBeenCalled();
    expect(enviarImagem).not.toHaveBeenCalled();
  });

  it("erro de rede reconcilia pelo UUID antes de aceitar; reenviar o mesmo arquivo reaproveita o UUID", async () => {
    prepararCenario();
    vi.mocked(enviarComplemento).mockRejectedValue(new TypeError("Failed to fetch"));
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    const card = await screen.findByRole("region", { name: "Detalhar um ponto" });
    fireEvent.click(within(card).getAllByRole("button", { name: /Detalhar/ })[0]);
    await screen.findByRole("dialog", { name: /Detalhe do ponto/ });
    const arquivo = new File(["detalhe"], "detalhe.jpg", { type: "image/jpeg", lastModified: 1 });

    escolherNaGaleriaDoPonto(arquivo);
    expect(await screen.findByText(/Não deu para confirmar se a foto chegou/)).toBeDefined();
    escolherNaGaleriaDoPonto(arquivo);
    await waitFor(() => expect(enviarComplemento).toHaveBeenCalledTimes(2));

    const [primeiro, segundo] = vi.mocked(enviarComplemento).mock.calls.map(([, comando]) => comando.solicitacaoId);
    expect(primeiro).toBe(segundo);
    expect(buscarComplementoPorSolicitacao).toHaveBeenCalledWith(10, primeiro);
    // outro arquivo é uma nova tentativa, com novo UUID
    escolherNaGaleriaDoPonto(new File(["outro"], "outro.jpg", { type: "image/jpeg", lastModified: 2 }));
    await waitFor(() => expect(enviarComplemento).toHaveBeenCalledTimes(3));
    expect(vi.mocked(enviarComplemento).mock.calls[2][1].solicitacaoId).not.toBe(primeiro);
  });

  it("se a tentativa já existe no servidor, aceita sem reenviar", async () => {
    prepararCenario();
    vi.mocked(enviarComplemento).mockRejectedValue(new TypeError("Failed to fetch"));
    vi.mocked(buscarComplementoPorSolicitacao).mockResolvedValue(complementoDto({ statusAnalise: "PENDENTE", resultadoComparacao: null }));
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    const card = await screen.findByRole("region", { name: "Detalhar um ponto" });
    fireEvent.click(within(card).getAllByRole("button", { name: /Detalhar/ })[0]);
    await screen.findByRole("dialog", { name: /Detalhe do ponto/ });

    escolherNaGaleriaDoPonto(new File(["detalhe"], "detalhe.jpg", { type: "image/jpeg" }));

    await waitFor(() => expect(screen.queryByRole("dialog", { name: /Detalhe do ponto/ })).toBeNull());
    expect(enviarComplemento).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/Não deu para confirmar/)).toBeNull();
  });

  it("conflito 409 recarrega o servidor e mostra o motivo sem perder a foto escolhida no chat", async () => {
    prepararCenario();
    vi.mocked(enviarComplemento).mockRejectedValue(new ApiError({
      type: "urn:vistoria:problem:complemento-conflict", title: "Esclarecimento indisponível", status: 409,
      detail: "Este ponto já tem um esclarecimento em andamento.",
    }));
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    const card = await screen.findByRole("region", { name: "Detalhar um ponto" });
    fireEvent.click(within(card).getAllByRole("button", { name: /Detalhar/ })[0]);
    await screen.findByRole("dialog", { name: /Detalhe do ponto/ });
    const consultasAntes = vi.mocked(buscarVistoria).mock.calls.length;

    escolherNaGaleriaDoPonto(new File(["detalhe"], "detalhe.jpg", { type: "image/jpeg" }));

    expect(await screen.findByText("Este ponto já tem um esclarecimento em andamento.")).toBeDefined();
    await waitFor(() => expect(vi.mocked(buscarVistoria).mock.calls.length).toBeGreaterThan(consultasAntes));
    expect(listarComplementos).toHaveBeenCalledTimes(2);
  });

  it("a foto de detalhe mostra a resposta da comparação dela e o resultado antigo não altera o novo", async () => {
    const antigo = complementoDto({
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", imagemDetalheId: 200, resultadoComparacao: "INCONCLUSIVO", dataCriacao: "2026-10-14T09:00:00Z",
    });
    const novo = complementoDto({ id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", imagemDetalheId: 201, dataCriacao: "2026-10-14T11:00:00Z" });
    prepararCenario({
      complementos: [antigo, novo],
      imagens: [imagem(100, "CONCLUIDA"), imagem(200, "CONCLUIDA", "DETALHE"), imagem(201, "CONCLUIDA", "DETALHE")],
    });
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);

    expect((await screen.findByTestId("resposta-200")).textContent).toContain("Ainda não foi possível esclarecer");
    expect(screen.getByTestId("resposta-201").textContent).toContain("O detalhe reforça o indício nas fotos");
    expect(screen.getByTestId("resposta-200").textContent).not.toMatch(/confirmado|resolvido/i);
    // o detalhe de complemento não vira "Foto de detalhe" comum nem muda a etapa/roteiro
    expect(screen.getAllByText(/Detalhe do ponto/).length).toBeGreaterThanOrEqual(2);
  });

  it("falha da comparação permite comparar de novo", async () => {
    const falho = complementoDto({ statusAnalise: "FALHOU", resultadoComparacao: null });
    prepararCenario({ complementos: [falho], imagens: [imagem(100, "CONCLUIDA"), imagem(200, "FALHOU", "DETALHE")] });
    vi.mocked(reanalisarComplemento).mockResolvedValue(complementoDto({ statusAnalise: "PENDENTE", resultadoComparacao: null }));
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    expect((await screen.findByTestId("resposta-200")).textContent).toContain("Não consegui comparar");

    fireEvent.click(screen.getByRole("button", { name: "Comparar de novo" }));

    await waitFor(() => expect(reanalisarComplemento).toHaveBeenCalledWith(10, falho.id));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Comparar de novo" })).toBeNull());
  });

  it("falha da comparação permite seguir sem o esclarecimento e deixa isso claro", async () => {
    const falho = complementoDto({ statusAnalise: "FALHOU", resultadoComparacao: null });
    prepararCenario({ complementos: [falho], imagens: [imagem(100, "CONCLUIDA"), imagem(200, "FALHOU", "DETALHE")] });
    vi.mocked(dispensarComplemento).mockResolvedValue({ ...falho, dispensadoEm: "2026-10-14T12:00:00Z" });
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    await screen.findByTestId("resposta-200");

    fireEvent.click(screen.getByRole("button", { name: "Continuar sem este esclarecimento" }));

    await waitFor(() => expect(dispensarComplemento).toHaveBeenCalledWith(10, falho.id, 1));
    await waitFor(() => expect(screen.getByTestId("resposta-200").textContent).toContain("sem este esclarecimento"));
    expect(screen.queryByRole("button", { name: "Comparar de novo" })).toBeNull();
  });

  it("retoma pelo complementoId da URL consultando o complemento certo", async () => {
    const retomado = complementoDto({ id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", imagemDetalheId: 200 });
    prepararCenario({ imagens: [imagem(100, "CONCLUIDA"), imagem(200, "CONCLUIDA", "DETALHE")] });
    vi.mocked(buscarComplemento).mockResolvedValue(retomado);
    render(<CapturaScreen vistoriaId={10} ambienteId={5} complementoInicial={{ complementoId: retomado.id, retorno: "VERIFICACAO" }} />);

    await waitFor(() => expect(buscarComplemento).toHaveBeenCalledWith(10, retomado.id));
    expect((await screen.findByTestId("resposta-200")).textContent).toContain("O detalhe reforça o indício nas fotos");
  });

  describe("voltar à revisão depois do detalhe", () => {
    const retomado = complementoDto({ id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", imagemDetalheId: 200 });

    function renderRetomada(complemento = retomado, status: VistoriaResponse["status"] = "EM_RASCUNHO") {
      push.mockReset();
      prepararCenario({ imagens: [imagem(100, "CONCLUIDA"), imagem(200, "CONCLUIDA", "DETALHE")] });
      vi.mocked(buscarVistoria).mockResolvedValue({
        ...vistoria([imagem(100, "CONCLUIDA"), imagem(200, "CONCLUIDA", "DETALHE")]), status,
        ambientes: [{ id: 5, tipo: "SALA", nome: "Sala", ordem: 0, elementosSugeridos: ["PAREDES"] }],
      });
      vi.mocked(buscarComplemento).mockResolvedValue(complemento);
      vi.mocked(listarComplementos).mockResolvedValue([complemento]);
      vi.mocked(submeterVistoria).mockReset().mockResolvedValue(vistoria());
      return render(<CapturaScreen vistoriaId={10} ambienteId={5} complementoInicial={{ complementoId: complemento.id, retorno: "VERIFICACAO" }} />);
    }

    it("resubmete pelo fluxo atual e segue para o gerando com a origem validada, nunca ao relatório", async () => {
      renderRetomada();
      const voltar = await screen.findByRole("button", { name: "Voltar à conferência" });
      await waitFor(() => expect((voltar as HTMLButtonElement).disabled).toBe(false));

      fireEvent.click(voltar);

      await waitFor(() => expect(submeterVistoria).toHaveBeenCalledWith(10, true));
      await waitFor(() => expect(push).toHaveBeenCalledWith("/imovel/10/gerando?origem=100-0&retorno=VERIFICACAO"));
      expect(push).not.toHaveBeenCalledWith(expect.stringContaining("relatorio"));
    });

    it("com a vistoria já em revisão apenas navega, sem submeter de novo", async () => {
      renderRetomada(retomado, "REVISAO_PENDENTE");
      // jornada: captura com revisão pendente redireciona; aqui a tela só precisa não submeter
      await waitFor(() => expect(buscarVistoria).toHaveBeenCalled());
      expect(submeterVistoria).not.toHaveBeenCalled();
    });

    it("espera a comparação terminar: em análise ou com falha sem tratamento o retorno fica desabilitado", async () => {
      renderRetomada(complementoDto({ id: retomado.id, statusAnalise: "PROCESSANDO", resultadoComparacao: null }));
      const voltar = await screen.findByRole("button", { name: "Voltar à conferência" });
      expect((voltar as HTMLButtonElement).disabled).toBe(true);
      fireEvent.click(voltar);
      expect(submeterVistoria).not.toHaveBeenCalled();
    });

    it("tela focada no ponto: sem convite para seguir o roteiro e com o retorno como ação principal", async () => {
      renderRetomada();
      const voltar = await screen.findByRole("button", { name: "Voltar à conferência" });
      await waitFor(() => expect((voltar as HTMLButtonElement).disabled).toBe(false));

      expect(voltar.className).toContain("button--primary");
      expect(screen.queryByTestId("btn-captura-primario")).toBeNull();
      expect(screen.queryByRole("button", { name: "Escolher da galeria" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Ir para os detalhes" })).toBeNull();
      expect(screen.queryByRole("region", { name: "Detalhar um ponto" })).toBeNull();
      expect(screen.getByRole("status", { name: "Esclarecimento do ponto" }).textContent)
        .toBe("Detalhe comparado. Volte à conferência para responder este ponto.");
    });

    it("enquanto compara, avisa que está comparando e o retorno espera", async () => {
      renderRetomada(complementoDto({ id: retomado.id, statusAnalise: "PROCESSANDO", resultadoComparacao: null }));
      const voltar = await screen.findByRole("button", { name: "Voltar à conferência" });

      expect((voltar as HTMLButtonElement).disabled).toBe(true);
      expect(screen.getByRole("status", { name: "Esclarecimento do ponto" }).textContent)
        .toBe("Comparando o detalhe com a foto original…");
    });

    it("falha do envio mostra o motivo e não navega", async () => {
      renderRetomada();
      vi.mocked(submeterVistoria).mockRejectedValue(new ApiError({
        type: "urn:vistoria:problem:complemento-conflict", title: "x", status: 409, detail: "Um esclarecimento por foto falhou.",
      }));
      const voltar = await screen.findByRole("button", { name: "Voltar à conferência" });
      await waitFor(() => expect((voltar as HTMLButtonElement).disabled).toBe(false));

      fireEvent.click(voltar);

      expect(await screen.findByText("Um esclarecimento por foto falhou.")).toBeDefined();
      expect(push).not.toHaveBeenCalled();
    });
  });
});
