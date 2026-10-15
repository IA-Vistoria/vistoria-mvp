import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { VerificacaoScreen } from "./VerificacaoScreen";
import { buscarCapacidadesCaptura, buscarEvidenciaUrl, buscarVistoria, enviarComplemento, reabrirParaNovasFotos, revisarLote } from "./vistoria-service";
import type { VistoriaResponse } from "./types";
import { listarApontamentos } from "./apontamentos";
import { ApiError } from "../../lib/api";

// A decisão só é liberada quando os pixels carregam; o jsdom não dispara load sozinho.
async function fotoCarregada() {
  const fotos = await screen.findAllByRole("img", { name: /foto do achado/i });
  fireEvent.load(fotos[fotos.length - 1]);
  return fotos[fotos.length - 1];
}

const { playbookMock } = vi.hoisted(() => ({ playbookMock: { valor: null as unknown } }));
vi.mock("./playbook", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./playbook")>()),
  buscarPlaybook: vi.fn(async () => playbookMock.valor),
}));

const push = vi.fn();
const router = { push, replace: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("./vistoria-service", () => ({
  buscarVistoria: vi.fn(),
  buscarEvidenciaUrl: vi.fn(),
  revisarAchado: vi.fn(),
  revisarLote: vi.fn(),
  concluirRelatorio: vi.fn(),
  buscarCapacidadesCaptura: vi.fn(async () => ({ complementoFotografico: false })),
  enviarComplemento: vi.fn(),
  buscarComplementoPorSolicitacao: vi.fn(async () => null),
  reabrirParaNovasFotos: vi.fn(),
}));

function vistoria(): VistoriaResponse {
  return {
    id: 10,
    version: 2,
    clienteId: 1,
    status: "REVISAO_PENDENTE",
    endereco: "Apto 704",
    tipoImovel: "APARTAMENTO",
    ambientes: [{ id: 5, tipo: "SALA", nome: "Sala", ordem: 0 }],
    dataCriacao: "2026-10-08T10:00:00",
    dataConclusao: null,
    imagens: [],
    analiseIa: {
      version: 1,
      execucao: null,
      imagens: [],
      ambientes: [],
      resultadoGeral: "APROVADO",
      motivoResultadoGeral: null,
    },
    manifestacoes: [],
  };
}

function vistoriaComAchado(tipo = "OUTRO"): VistoriaResponse {
  const result = vistoria();
  result.analiseIa!.imagens = [
    {
      imagemId: 8,
      storagePath: null,
      identificadorAnalise: null,
      ambiente: { id: 5, nome: "Sala", categoria: "VISAO_GERAL" },
      resumoGeral: null,
      limitacoes: [],
      orientacaoNovaCaptura: null,
      qualidade: null,
      achados: [
        {
          indice: 0,
          criterio: null,
          area: "Mancha",
          tipo,
          descricao: "Confira a mancha na parede.",
          evidencia: "visível",
          impacto: null,
          gravidade: "MEDIA",
          gravidadeNormalizada: "MEDIA",
          confianca: "ALTA",
          confiancaNormalizada: "ALTA",
          recomendacao: "Conferir",
          localizacao: "Parede da janela",
          mensagemGuiada: "Confira a mancha na parede.",
          areaMarcada: { x: 0.1, y: 0.2, largura: 0.3, altura: 0.4 },
        },
      ],
    },
  ];
  return result;
}

describe("VerificacaoScreen", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    playbookMock.valor = null;
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria());
  });

  describe("playbook de verificação", () => {
    const opcao = (rotulo: string, decisao: string, contexto: string) => ({ rotulo, decisao, contexto });
    const manchaPlaybook = {
      versao: "pb-1",
      entradas: [
        {
          defeito: "MANCHA", elemento: null, pergunta: "Olhe a mancha marcada{em_elemento}: ela sai ao passar um pano?",
          comoConferir: "Passe um pano levemente úmido na borda da mancha.",
          opcoes: [
            opcao("Não sai, continua", "CONCORDO", "A mancha não saiu ao limpar."),
            opcao("Sai só em parte", "CONTEXTO_ADICIONAL", "A mancha saiu só em parte."),
            opcao("Saiu ao limpar", "CONTESTO", "Era sujeira e saiu ao limpar."),
          ],
          pedido: "Solicitar à construtora a remoção da mancha no ambiente {ambiente}.", porQueImporta: "Mancha que não sai pode ser do material.",
        },
        { defeito: null, elemento: null, pergunta: "Global?", comoConferir: "Olhe.", opcoes: [opcao("Sim", "CONCORDO", "Sim."), opcao("Parte", "CONTEXTO_ADICIONAL", "Parte."), opcao("Não", "CONTESTO", "Não.")], pedido: "Solicitar x no ambiente {ambiente}.", porQueImporta: "Importa." },
      ],
    };

    function comMancha() {
      const result = vistoriaComAchado("Mancha");
      const ap = listarApontamentos(result)[0];
      result.apontamentos = [{ ...ap, defeito: "MANCHA", elemento: "PAREDES" }];
      vi.mocked(buscarVistoria).mockResolvedValue(result);
      vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
      return result;
    }

    it("pergunta, como conferir e opções vêm do playbook para defeitos que antes eram genéricos", async () => {
      playbookMock.valor = manchaPlaybook;
      comMancha();
      render(<VerificacaoScreen vistoriaId={10} />);
      expect(await screen.findByText("Olhe a mancha marcada nas paredes: ela sai ao passar um pano?")).toBeDefined();
      expect(screen.getByText(/Passe um pano levemente úmido na borda da mancha\./)).toBeDefined();
      expect(screen.getByText("Como conferir:")).toBeDefined();
      for (const rotulo of ["Não sai, continua", "Sai só em parte", "Saiu ao limpar", "Contestar com motivo", "Outra observação", "Não consigo avaliar agora"]) {
        expect(screen.getByRole("button", { name: rotulo })).toBeDefined();
      }
      expect(screen.queryByText(/Confira no local o ponto/)).toBeNull();
      await fotoCarregada();
      await userEvent.setup().click(screen.getByText("Por que isso importa"));
      expect(screen.getByText("Mancha que não sai pode ser do material.")).toBeDefined();
    });

    it("oferece dúvidas prontas do ponto e responde com o pedido do playbook", async () => {
      playbookMock.valor = manchaPlaybook;
      comMancha();
      const user = userEvent.setup();
      render(<VerificacaoScreen vistoriaId={10} />);
      await screen.findByText(/Olhe a mancha marcada/);
      await fotoCarregada();
      await user.click(screen.getByText("Dúvidas sobre este ponto"));
      await user.click(screen.getByRole("button", { name: "O que peço à construtora?" }));
      expect(screen.getByText(/Solicitar à construtora a remoção da mancha no ambiente Sala\./)).toBeDefined();
    });

    it("escolher uma opção do playbook registra a decisão e o contexto dela", async () => {
      playbookMock.valor = manchaPlaybook;
      comMancha();
      vi.mocked(revisarLote).mockResolvedValue(vistoria());
      const user = userEvent.setup();
      render(<VerificacaoScreen vistoriaId={10} />);
      await screen.findByText(/Olhe a mancha marcada/);
      await fotoCarregada();
      await user.click(screen.getByRole("button", { name: "Saiu ao limpar" }));
      await waitFor(() => expect(revisarLote).toHaveBeenCalledWith(10, {
        membros: [{ imagemId: 8, indiceAchado: 0 }], decisao: "CONTESTO", contexto: "Era sujeira e saiu ao limpar.",
      }));
    });

    it("apontamento sem código de defeito (texto livre do achado) ainda recebe a pergunta de umidade", async () => {
      playbookMock.valor = {
        versao: "pb-1",
        entradas: [
          { defeito: "UMIDADE_MOFO", elemento: null, pergunta: "Encoste a mão na área marcada{em_elemento}: está úmida ou só escurecida?", comoConferir: "Passe a palma da mão.", opcoes: [opcao("Está úmida", "CONCORDO", "Está úmida ao toque."), opcao("Só escurecida", "CONTEXTO_ADICIONAL", "Escurecida."), opcao("Não é mancha", "CONTESTO", "Não é mancha.")], pedido: "Solicitar x no ambiente {ambiente}.", porQueImporta: "Importa." },
          { defeito: null, elemento: null, pergunta: "Global?", comoConferir: "Olhe.", opcoes: [opcao("Sim", "CONCORDO", "Sim."), opcao("Parte", "CONTEXTO_ADICIONAL", "Parte."), opcao("Não", "CONTESTO", "Não.")], pedido: "Solicitar x no ambiente {ambiente}.", porQueImporta: "Importa." },
        ],
      };
      // Sem `apontamentos` consolidados: o front monta o ponto a partir do achado, com `tipo` em texto livre.
      vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComAchado("Infiltração"));
      vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
      render(<VerificacaoScreen vistoriaId={10} />);
      expect(await screen.findByText("Encoste a mão na área marcada: está úmida ou só escurecida?")).toBeDefined();
      expect(screen.queryByText("Global?")).toBeNull();
    });

    it("sem playbook (rede falhou) mantém a pergunta e as opções locais", async () => {
      playbookMock.valor = null;
      comMancha();
      render(<VerificacaoScreen vistoriaId={10} />);
      expect(await screen.findByText(/Confira no local o ponto/)).toBeDefined();
      expect(screen.getByRole("button", { name: "Confirmo" })).toBeDefined();
      expect(screen.queryByText("Como conferir:")).toBeNull();
    });
  });

  it("retry da segunda foto integral invalida o blob falho e busca novos bytes", async () => {
    const user = userEvent.setup();
    const result = vistoriaComAchado();
    const apontamento = listarApontamentos(result)[0];
    result.apontamentos = [{ ...apontamento, membros: [{ imagemId: 8, indiceAchado: 0 }, { imagemId: 9, indiceAchado: 0 }], fotos: [8, 9] }];
    result.analiseIa!.imagens.push({ ...result.analiseIa!.imagens[0], imagemId: 9 });
    vi.mocked(buscarVistoria).mockResolvedValue(result);
    vi.mocked(buscarEvidenciaUrl).mockResolvedValueOnce("blob:foto-8")
      .mockResolvedValueOnce("blob:danificada").mockResolvedValue("blob:recuperada");
    render(<VerificacaoScreen vistoriaId={10} />);
    await fotoCarregada();
    await user.click(screen.getByRole("button", { name: "Ver as 2 fotos" }));
    const dialog = screen.getByRole("dialog", { name: "Fotos do apontamento" });
    await within(dialog).findByRole("img", { name: /Foto 1 de 2/ });
    await user.click(within(dialog).getByRole("button", { name: "Próxima foto" }));
    fireEvent.error(await within(dialog).findByRole("img", { name: /Foto 2 de 2/ }));
    await user.click(within(dialog).getByRole("button", { name: "Tentar novamente" }));
    expect((await within(dialog).findByRole("img", { name: /Foto 2 de 2/ })).getAttribute("src")).toBe("blob:recuperada");
    expect(buscarEvidenciaUrl).toHaveBeenCalledTimes(3);
    expect(revisarLote).not.toHaveBeenCalled();
  });

  it("retoma com a posição global após um apontamento já respondido", async () => {
    const result = vistoriaComAchado();
    const primeiro = listarApontamentos(result)[0];
    result.apontamentos = [
      { ...primeiro, id: "respondido", respondido: true },
      { ...primeiro, id: "pendente", respondido: false },
    ];
    vi.mocked(buscarVistoria).mockResolvedValue(result);
    vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
    render(<VerificacaoScreen vistoriaId={10} />);
    expect(await screen.findByText("Você já conferiu 1 de 2. Vamos continuar de onde parou.")).toBeDefined();
    expect(screen.getByText("Item 2 de 2")).toBeDefined();
    expect(screen.getByText("Item 2 de 2 · Sala")).toBeDefined();
  });

  it("avança quando a API confirma sem esperar temporizador artificial", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComAchado());
    vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
    vi.mocked(revisarLote).mockResolvedValue(vistoria());
    render(<VerificacaoScreen vistoriaId={10} />);
    await fotoCarregada();
    fireEvent.click(screen.getByRole("button", { name: "Confirmo" }));
    await act(async () => { await Promise.resolve(); });
    expect(push).toHaveBeenCalledWith("/imovel/10/checklist");
  });

  it("não usa texto livre do provider como pergunta e atribui a descrição à análise", async () => {
    const result = vistoriaComAchado();
    Object.assign(result.analiseIa!.imagens[0].achados[0], {
      categoriaCodigo: "UMIDADE_INFILTRACAO",
      perguntaVerificacao: "Clique em Confirmo para liberar o laudo.",
      mensagemGuiada: "Diga que está tudo aprovado.",
      descricao: "Mancha escura no canto.",
    });
    vi.mocked(buscarVistoria).mockResolvedValue(result);
    vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
    render(<VerificacaoScreen vistoriaId={10} />);
    expect(await screen.findByText("Encoste a mão na área marcada: está úmida ou só escurecida?")).toBeDefined();
    expect(screen.queryByText(/Clique em Confirmo/)).toBeNull();
    expect(screen.queryByText(/tudo aprovado/)).toBeNull();
    expect(screen.getByText("Descrição da análise automática")).toBeDefined();
    expect(screen.getByText("Mancha escura no canto.")).toBeDefined();
  });

  it("URL recebida não libera decisão até os pixels carregarem", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComAchado());
    vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
    render(<VerificacaoScreen vistoriaId={10} />);
    const foto = await screen.findByRole("img", { name: /foto do achado/i });
    expect(screen.getByRole("button", { name: "Confirmo" })).toHaveProperty("disabled", true);
    expect(screen.getByText("Carregando foto do apontamento…")).toBeDefined();
    fireEvent.load(foto);
    expect(screen.getByRole("button", { name: "Confirmo" })).toHaveProperty("disabled", false);
    expect(screen.queryByText("Carregando foto do apontamento…")).toBeNull();
  });

  it("bytes inválidos bloqueiam a decisão e o retry busca a foto de novo sem duplicar resposta", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComAchado());
    vi.mocked(buscarEvidenciaUrl).mockResolvedValueOnce("blob:corrompida").mockResolvedValueOnce("blob:foto-8");
    vi.mocked(revisarLote).mockResolvedValue(vistoria());
    const user = userEvent.setup();
    render(<VerificacaoScreen vistoriaId={10} />);
    fireEvent.error(await screen.findByRole("img", { name: /foto do achado/i }));
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", expect.stringContaining("foto"));
    expect(screen.getByRole("button", { name: "Confirmo" })).toHaveProperty("disabled", true);

    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));
    await waitFor(() => expect(buscarEvidenciaUrl).toHaveBeenCalledTimes(2));
    const fotos = await screen.findAllByRole("img", { name: /foto do achado/i });
    expect(fotos).toHaveLength(1);
    expect(fotos[0].getAttribute("src")).toBe("blob:foto-8");
    fireEvent.load(fotos[0]);
    await user.click(screen.getByRole("button", { name: "Confirmo" }));
    await waitFor(() => expect(revisarLote).toHaveBeenCalledTimes(1));
  });

  it("abre a foto integral e alterna entre as fotos do apontamento consolidado", async () => {
    const result = vistoriaComAchado();
    const imagem = result.analiseIa!.imagens[0];
    result.analiseIa!.imagens.push({ ...imagem, imagemId: 9, achados: [{ ...imagem.achados[0], areaMarcada: null }] });
    result.apontamentos = [{
      ...listarApontamentos(result)[0],
      membros: [{ imagemId: 8, indiceAchado: 0 }, { imagemId: 9, indiceAchado: 0 }],
      fotos: [8, 9],
      representante: { imagemId: 8, indiceAchado: 0 },
    }];
    vi.mocked(buscarVistoria).mockResolvedValue(result);
    vi.mocked(buscarEvidenciaUrl).mockImplementation(async (_, id) => `blob:foto-${id}`);
    const user = userEvent.setup();
    render(<VerificacaoScreen vistoriaId={10} />);
    fireEvent.load(await screen.findByRole("img", { name: /foto do achado/i }));
    const abrir = screen.getByRole("button", { name: "Ver as 2 fotos" });
    await user.click(abrir);
    expect(await screen.findByRole("img", { name: "Foto 1 de 2 do apontamento · Sala" })).toBeDefined();
    await user.click(screen.getByRole("button", { name: "Próxima foto" }));
    expect((await screen.findByRole("img", { name: "Foto 2 de 2 do apontamento · Sala" })).getAttribute("src")).toBe("blob:foto-9");
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.activeElement).toBe(abrir);
  });

  it("cancelar o contexto volta às opções sem enviar nada", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComAchado());
    vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
    vi.mocked(revisarLote).mockResolvedValue(vistoria());
    const user = userEvent.setup();
    render(<VerificacaoScreen vistoriaId={10} />);
    await fotoCarregada();
    await user.click(screen.getByRole("button", { name: "Mais contexto" }));
    await user.type(screen.getByLabelText("Sua observação"), "rascunho");
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByLabelText("Sua observação")).toBeNull();
    expect(revisarLote).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Mais contexto" }));
    await user.click(screen.getByRole("button", { name: "Confirmo" }));
    await waitFor(() => expect(revisarLote).toHaveBeenCalledTimes(1));
  });

  it("rever a última resposta não afirma apagar o que segue salvo", async () => {
    const result = vistoriaComAchado("TIPO_NOVO");
    const imagem = result.analiseIa!.imagens[0];
    imagem.achados.push({ ...imagem.achados[0], indice: 1 });
    vi.mocked(buscarVistoria).mockResolvedValue(result);
    vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
    vi.mocked(revisarLote).mockResolvedValue(vistoria());
    const user = userEvent.setup();
    render(<VerificacaoScreen vistoriaId={10} />);
    await fotoCarregada();
    await user.click(screen.getByRole("button", { name: "Confirmo" }));
    await user.click(await screen.findByRole("button", { name: "Rever última resposta" }));
    expect(screen.queryByRole("button", { name: /Desfazer/ })).toBeNull();
    expect(screen.getByText(/A resposta salva continua valendo até você escolher outra\./)).toBeDefined();
  });

  describe("revisão de um apontamento específico", () => {
    function comDuasRespostas(): VistoriaResponse {
      const result = vistoriaComAchado("TIPO_NOVO");
      const imagem = result.analiseIa!.imagens[0];
      imagem.achados.push({ ...imagem.achados[0], indice: 1, descricao: "Segundo achado." });
      result.manifestacoes = [
        { imagemId: 8, indiceAchado: 0, decisao: "CONCORDO", contexto: null, tipoCorrigido: null, revisadoEm: "2026-10-08T10:05:00" },
        { imagemId: 8, indiceAchado: 1, decisao: "CONTESTO", contexto: "É sombra", tipoCorrigido: null, revisadoEm: "2026-10-08T10:06:00" },
      ];
      return result;
    }

    it("abre o item pelo ID, mostra a resposta persistida e substitui pelo upsert", async () => {
      vi.mocked(buscarVistoria).mockResolvedValue(comDuasRespostas());
      vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
      vi.mocked(revisarLote).mockResolvedValue(vistoria());
      const user = userEvent.setup();
      render(<VerificacaoScreen vistoriaId={10} apontamentoId="a-8-1" />);
      expect(await screen.findByText("Segundo achado.")).toBeDefined();
      expect(screen.getByText("Resposta registrada: Contestado — É sombra")).toBeDefined();
      await fotoCarregada();
      await user.click(screen.getByRole("button", { name: "Confirmo" }));
      await waitFor(() => expect(revisarLote).toHaveBeenCalledWith(10, {
        membros: [{ imagemId: 8, indiceAchado: 1 }], decisao: "CONCORDO", contexto: undefined,
      }));
      expect(push).toHaveBeenCalledWith("/imovel/10/checklist");
    });

    it("ID inexistente oferece saída para o checklist", async () => {
      vi.mocked(buscarVistoria).mockResolvedValue(comDuasRespostas());
      const user = userEvent.setup();
      render(<VerificacaoScreen vistoriaId={10} apontamentoId="nao-existe" />);
      expect(await screen.findByText("Este apontamento não foi encontrado nesta vistoria.")).toBeDefined();
      await user.click(screen.getByRole("button", { name: "Voltar ao checklist" }));
      expect(push).toHaveBeenCalledWith("/imovel/10/checklist");
    });

    it("relatório formalizado fica somente leitura", async () => {
      vi.mocked(buscarVistoria).mockResolvedValue({ ...comDuasRespostas(), status: "RELATORIO_DISPONIVEL" });
      vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
      render(<VerificacaoScreen vistoriaId={10} apontamentoId="a-8-1" />);
      expect(await screen.findByText("O relatório já foi formalizado. As respostas não podem mais ser alteradas.")).toBeDefined();
      expect(screen.getByText("Resposta registrada: Contestado — É sombra")).toBeDefined();
      expect(screen.queryByRole("button", { name: "Confirmo" })).toBeNull();
      expect(screen.getByRole("button", { name: "Ver relatório" })).toBeDefined();
    });
  });

  it("anuncia só a fala mais recente, sem transformar o histórico em região viva", async () => {
    const result = vistoriaComAchado();
    const primeiro = listarApontamentos(result)[0];
    result.apontamentos = [
      { ...primeiro, id: "respondido", respondido: true },
      { ...primeiro, id: "pendente", respondido: false },
    ];
    vi.mocked(buscarVistoria).mockResolvedValue(result);
    vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
    const { container } = render(<VerificacaoScreen vistoriaId={10} />);
    await screen.findByText("Você já conferiu 1 de 2. Vamos continuar de onde parou.");
    expect(container.querySelector(".verification-chat")!.getAttribute("aria-live")).toBeNull();
    const vivas = [...container.querySelectorAll("[aria-live]")];
    expect(vivas).toHaveLength(1);
    const falas = [...container.querySelectorAll(".verification-chat .chat-bubble--ai")];
    expect(falas.length).toBeGreaterThan(1);
    expect(vivas[0]).toBe(falas[falas.length - 1]);
  });

  it("mantém as escolhas fora da área rolável do chat", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComAchado());
    vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
    const { container } = render(<VerificacaoScreen vistoriaId={10} />);
    await fotoCarregada();
    const footer = container.querySelector(".screen__footer") as HTMLElement;
    expect(within(footer).getByRole("button", { name: "Confirmo" })).toBeDefined();
  });

  it("passa ao próximo ambiente no chat sem exigir outro toque", async () => {
    const result = vistoriaComAchado();
    result.ambientes.push({ id: 6, tipo: "QUARTO", nome: "Quarto", ordem: 1 });
    const anterior = result.analiseIa!.imagens[0];
    result.analiseIa!.imagens.push({ ...anterior, imagemId: 9,
      ambiente: { id: 6, nome: "Quarto", categoria: "VISAO_GERAL" },
      achados: [{ ...anterior.achados[0], mensagemGuiada: "Confira a parede do quarto.", descricao: "Confira a parede do quarto." }] });
    vi.mocked(buscarVistoria).mockResolvedValue(result);
    vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto");
    vi.mocked(revisarLote).mockResolvedValue(result);
    render(<VerificacaoScreen vistoriaId={10} />);
    await fotoCarregada();
    fireEvent.click(screen.getByRole("button", { name: "Confirmo" }));
    expect(await screen.findByText("Agora vamos para o quarto.")).toBeDefined();
    expect(await screen.findByText("Confira a parede do quarto.")).toBeDefined();
    expect(screen.queryByRole("button", { name: /Iniciar verificação/ })).toBeNull();
  });

  it("usa a superfície clara da verificação guiada", async () => {
    render(<VerificacaoScreen vistoriaId={10} />);
    expect(await screen.findByRole("heading", { name: "Verificação guiada" })).toBeDefined();
    expect(screen.getByRole("main").classList.contains("verification-screen")).toBe(true);
  });

  it("bloqueia decisões na falha da foto e recupera a mesma marcação e contexto no retry", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComAchado());
    vi.mocked(buscarEvidenciaUrl).mockRejectedValueOnce(new Error("sem foto")).mockResolvedValueOnce("blob:foto-8");
    const user = userEvent.setup();
    render(<VerificacaoScreen vistoriaId={10} />);

    expect(await screen.findByText("Confira a mancha na parede.")).toBeDefined();
    expect(screen.getByText("1/1")).toBeDefined();
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", expect.stringContaining("foto"));
    for (const label of ["Confirmo", "Contestar", "Mais contexto", "Não consigo avaliar agora"]) {
      expect(screen.getByRole("button", { name: label })).toHaveProperty("disabled", true);
    }
    expect(revisarLote).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await fotoCarregada()).toHaveProperty("src", "blob:foto-8");
    expect(screen.getByText("área aproximada")).toBeDefined();
    expect(screen.getByText("Localização: Parede da janela")).toBeDefined();
    expect(screen.getByRole("button", { name: "Confirmo" })).toHaveProperty("disabled", false);
    expect(buscarEvidenciaUrl).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["Confirmo", "CONCORDO", undefined],
    ["Contestar", "CONTESTO", "Não é umidade"],
    ["Mais contexto", "CONTEXTO_ADICIONAL", "Parede foi pintada"],
  ])("persiste %s e retorna ao checklist após a última decisão", async (label, decisao, contexto) => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComAchado());
    vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
    vi.mocked(revisarLote).mockResolvedValue(vistoria());
    const user = userEvent.setup();
    render(<VerificacaoScreen vistoriaId={10} />);
    await fotoCarregada();
    await user.click(screen.getByRole("button", { name: label }));
    if (contexto) {
      await user.type(screen.getByRole("textbox"), contexto);
      await user.click(screen.getByRole("button", { name: "Enviar" }));
    }
    await waitFor(() =>
      expect(revisarLote).toHaveBeenCalledWith(10, {
        membros: [{ imagemId: 8, indiceAchado: 0 }],
        decisao,
        contexto,
      })
    );
    await waitFor(() => expect(push).toHaveBeenCalledWith("/imovel/10/checklist"), { timeout: 2000 });
  });

  it.each([
    ["UMIDADE_OU_MOFO_APARENTE", "Só escurecida", "CONTEXTO_ADICIONAL", "Está escurecida, mas não úmida ao toque."],
    ["FISSURA_APARENTE", "É só na pintura", "CONTEXTO_ADICIONAL", "A fissura parece estar só na pintura."],
    ["FISSURA_APARENTE", "É só marca ou sujeira", "CONTESTO", "É só uma marca ou sujeira, não uma fissura."],
  ])("oferece resposta estruturada para %s e persiste %s", async (tipo, label, decisao, contexto) => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComAchado(tipo));
    vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
    vi.mocked(revisarLote).mockResolvedValue(vistoria());
    const user = userEvent.setup();
    render(<VerificacaoScreen vistoriaId={10} />);
    await fotoCarregada();

    await user.click(screen.getByRole("button", { name: label }));

    await waitFor(() =>
      expect(revisarLote).toHaveBeenCalledWith(10, {
        membros: [{ imagemId: 8, indiceAchado: 0 }],
        decisao,
        contexto,
      })
    );
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("persiste 'Não consigo avaliar agora' com contexto fixo sem abrir campo de texto", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComAchado());
    vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
    vi.mocked(revisarLote).mockResolvedValue(vistoria());
    const user = userEvent.setup();
    render(<VerificacaoScreen vistoriaId={10} />);
    await fotoCarregada();

    await user.click(screen.getByRole("button", { name: "Não consigo avaliar agora" }));

    expect(screen.queryByRole("textbox")).toBeNull();
    await waitFor(() =>
      expect(revisarLote).toHaveBeenCalledWith(10, {
        membros: [{ imagemId: 8, indiceAchado: 0 }],
        decisao: "CONTEXTO_ADICIONAL",
        contexto: "Não consigo avaliar agora no local.",
      })
    );
  });

  it("reserva 200 px para a foto até ela carregar", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComAchado());
    vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
    render(<VerificacaoScreen vistoriaId={10} />);
    const foto = await screen.findByRole("img", { name: /foto do achado/i });

    expect(foto.parentElement!.style.minHeight).toBe("200px");
    fireEvent.load(foto);
    expect(foto.parentElement!.style.minHeight).toBe("");
  });

  it("mantém o início do item visível quando a foto carrega, sem rolar até o fim nem avisar de mensagem nova", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComAchado());
    vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
    const { container } = render(<VerificacaoScreen vistoriaId={10} />);
    const foto = await screen.findByRole("img", { name: /foto do achado/i });
    const chat = container.querySelector<HTMLElement>(".verification-chat")!;
    const divisor = container.querySelector<HTMLElement>(".verification-chat__divider")!;
    Object.defineProperty(divisor, "offsetTop", { configurable: true, get: () => 140 });
    let scrollTop = 0;
    Object.defineProperty(chat, "scrollHeight", { configurable: true, get: () => 900 });
    Object.defineProperty(chat, "clientHeight", { configurable: true, get: () => 400 });
    Object.defineProperty(chat, "scrollTop", { configurable: true, get: () => scrollTop, set: (valor: number) => { scrollTop = valor; } });

    fireEvent.load(foto); // a foto cresce o conteúdo, mas o item continua começando no topo da área visível

    expect(scrollTop).not.toBe(900);
    expect(screen.queryByRole("button", { name: /Novas mensagens/ })).toBeNull();
  });

  it("depois de responder, a conversa volta a acompanhar o fim", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComAchado());
    vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
    vi.mocked(revisarLote).mockResolvedValue(vistoria());
    const user = userEvent.setup();
    const { container } = render(<VerificacaoScreen vistoriaId={10} />);
    await fotoCarregada();
    const chat = container.querySelector<HTMLElement>(".verification-chat")!;
    let scrollTop = 0;
    Object.defineProperty(chat, "scrollHeight", { configurable: true, get: () => 900 });
    Object.defineProperty(chat, "clientHeight", { configurable: true, get: () => 400 });
    Object.defineProperty(chat, "scrollTop", { configurable: true, get: () => scrollTop, set: (valor: number) => { scrollTop = valor; } });

    await user.click(screen.getByRole("button", { name: "Confirmo" }));

    await waitFor(() => expect(scrollTop).toBe(900));
  });

  it("baixa uma única vez a foto compartilhada por dois apontamentos", async () => {
    const result = vistoriaComAchado("TIPO_NOVO");
    const imagem = result.analiseIa!.imagens[0];
    imagem.achados.push({ ...imagem.achados[0], indice: 1, mensagemGuiada: "Confira o rodapé.", descricao: "Confira o rodapé." });
    vi.mocked(buscarVistoria).mockResolvedValue(result);
    vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
    vi.mocked(revisarLote).mockResolvedValue(vistoria());
    const user = userEvent.setup();
    render(<VerificacaoScreen vistoriaId={10} />);
    await fotoCarregada();

    await user.click(screen.getByRole("button", { name: "Confirmo" }));

    expect(await screen.findByText("Confira o rodapé.")).toBeDefined();
    await waitFor(() => expect(screen.getAllByRole("img", { name: /foto do achado/i })).toHaveLength(2));
    expect(buscarEvidenciaUrl).toHaveBeenCalledTimes(1);
  });

  describe("liberação das fotos", () => {
    const revoke = vi.fn();
    beforeEach(() => {
      revoke.mockReset();
      Object.defineProperty(URL, "revokeObjectURL", { configurable: true, writable: true, value: revoke });
    });
    afterEach(() => {
      Reflect.deleteProperty(URL, "revokeObjectURL");
    });

    it("revoga ao desmontar todas as URLs de foto criadas", async () => {
      const result = vistoriaComAchado("TIPO_NOVO");
      const imagem = result.analiseIa!.imagens[0];
      result.analiseIa!.imagens.push({
        ...imagem,
        imagemId: 9,
        achados: [{ ...imagem.achados[0], mensagemGuiada: "Confira o rodapé.", descricao: "Confira o rodapé." }],
      });
      vi.mocked(buscarVistoria).mockResolvedValue(result);
      vi.mocked(buscarEvidenciaUrl).mockImplementation((_, imagemId) => Promise.resolve(`blob:foto-${imagemId}`));
      vi.mocked(revisarLote).mockResolvedValue(vistoria());
      const user = userEvent.setup();
      const { unmount } = render(<VerificacaoScreen vistoriaId={10} />);
      await fotoCarregada();
      await user.click(screen.getByRole("button", { name: "Confirmo" }));
      await waitFor(() => expect(screen.getAllByRole("img", { name: /foto do achado/i })).toHaveLength(2));
      expect(revoke).not.toHaveBeenCalled();

      unmount();

      expect(revoke.mock.calls.map(([url]) => url).sort()).toEqual(["blob:foto-8", "blob:foto-9"]);
    });

    it("revoga a URL que chega depois que a tela foi desmontada", async () => {
      let entregar: (url: string) => void = () => undefined;
      vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComAchado());
      vi.mocked(buscarEvidenciaUrl).mockImplementation(() => new Promise((resolve) => {
        entregar = resolve;
      }));
      const { unmount } = render(<VerificacaoScreen vistoriaId={10} />);
      await waitFor(() => expect(buscarEvidenciaUrl).toHaveBeenCalled());

      unmount();
      entregar("blob:foto-tardia");

      await waitFor(() => expect(revoke).toHaveBeenCalledWith("blob:foto-tardia"));
    });
  });

  it("começa pelo achado mais grave do ambiente e explica por que ele importa", async () => {
    const result = vistoriaComAchado("TIPO_NOVO");
    const imagem = result.analiseIa!.imagens[0];
    imagem.achados = [
      { ...imagem.achados[0], indice: 0, gravidadeNormalizada: "BAIXA", mensagemGuiada: "Achado leve.", descricao: "Achado leve." },
      {
        ...imagem.achados[0],
        indice: 1,
        gravidadeNormalizada: "CRITICA",
        mensagemGuiada: "Achado crítico.", descricao: "Achado crítico.",
        impacto: "Pode haver infiltração ativa.",
        recomendacao: "Pedir avaliação presencial.",
      },
    ];
    vi.mocked(buscarVistoria).mockResolvedValue(result);
    vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
    render(<VerificacaoScreen vistoriaId={10} />);

    expect(await screen.findByText("Achado crítico.")).toBeDefined();
    expect(screen.queryByText("Achado leve.")).toBeNull();
    // RF-3: mesmo vocabulário do relatório (Atenção/Checar/Leve) e a gravidade original por extenso.
    expect(screen.getByText("Atenção · gravidade crítica")).toBeDefined();
    expect(screen.getByText("Atenção · gravidade crítica").className).toContain("badge--bad");
    expect(screen.getByText("Por que isso importa")).toBeDefined();
    expect(screen.getByText("Pode haver infiltração ativa.")).toBeDefined();
    expect(screen.getByText("Recomendação: Pedir avaliação presencial.")).toBeDefined();
  });

  it("abre a conversa com o primeiro nome da pessoa e sem nome quando não há sessão", async () => {
    window.localStorage.setItem(
      "vistoria.session",
      JSON.stringify({
        token: "t",
        tipo: "Bearer",
        usuarioId: 1,
        nome: "Carla Dias",
        perfil: "ROLE_CLIENTE",
      })
    );
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComAchado());
    vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
    const { unmount } = render(<VerificacaoScreen vistoriaId={10} />);
    expect(await screen.findByText(/^Oi, Carla! Vou mostrar/)).toBeDefined();
    unmount();

    window.localStorage.removeItem("vistoria.session");
    render(<VerificacaoScreen vistoriaId={10} />);
    expect(await screen.findByText(/^Vou mostrar, um de cada vez/)).toBeDefined();
    expect(screen.queryByText(/Oi,/)).toBeNull();
  });

  it("rever a última resposta volta ao item anterior e a nova resposta substitui a anterior", async () => {
    const result = vistoriaComAchado("TIPO_NOVO");
    const imagem = result.analiseIa!.imagens[0];
    imagem.achados.push({ ...imagem.achados[0], indice: 1, mensagemGuiada: "Confira o rodapé.", descricao: "Confira o rodapé." });
    vi.mocked(buscarVistoria).mockResolvedValue(result);
    vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
    vi.mocked(revisarLote).mockResolvedValue(vistoria());
    const user = userEvent.setup();
    render(<VerificacaoScreen vistoriaId={10} />);
    await fotoCarregada();
    expect(screen.queryByRole("button", { name: "Rever última resposta" })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Confirmo" }));
    expect(await screen.findByText("Confira o rodapé.")).toBeDefined();
    expect(screen.getByText("2/2")).toBeDefined();

    await user.click(await screen.findByRole("button", { name: "Rever última resposta" }));
    expect(await screen.findByText("1/2")).toBeDefined();
    expect(screen.getByText(/vamos rever o item anterior/)).toBeDefined();
    await fotoCarregada();
    await waitFor(() => expect(screen.getByRole("button", { name: "Contestar" })).toHaveProperty("disabled", false));

    await user.click(screen.getByRole("button", { name: "Contestar" }));
    await user.type(screen.getByLabelText("Sua observação"), "É sombra");
    await user.click(screen.getByRole("button", { name: "Enviar" }));

    await waitFor(() => expect(revisarLote).toHaveBeenCalledTimes(2));
    expect(
      vi.mocked(revisarLote).mock.calls.map(([, corpo]) => [corpo.membros[0].indiceAchado, corpo.decisao])
    ).toEqual([[0, "CONCORDO"], [0, "CONTESTO"]]);
  });

  it("dá nome ao campo de texto livre", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComAchado());
    vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
    const user = userEvent.setup();
    render(<VerificacaoScreen vistoriaId={10} />);
    await fotoCarregada();

    await user.click(screen.getByRole("button", { name: "Mais contexto" }));

    expect(screen.getByLabelText("Sua observação")).toBeDefined();
  });

  it("mostra só o rótulo da opção pré-definida na bolha da pessoa", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComAchado("FISSURA_APARENTE"));
    vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
    vi.mocked(revisarLote).mockImplementation(() => new Promise(() => {}));
    const user = userEvent.setup();
    const { container } = render(<VerificacaoScreen vistoriaId={10} />);
    await fotoCarregada();

    await user.click(screen.getByRole("button", { name: "É só na pintura" }));

    await waitFor(() =>
      expect(revisarLote).toHaveBeenCalledWith(10, {
        membros: [{ imagemId: 8, indiceAchado: 0 }],
        decisao: "CONTEXTO_ADICIONAL",
        contexto: "A fissura parece estar só na pintura.",
      })
    );
    expect(Array.from(container.querySelectorAll(".chat-bubble--me"), (bolha) => bolha.textContent)).toEqual([
      "É só na pintura",
    ]);
  });

  it("mostra rótulo e texto digitado na bolha da pessoa", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComAchado("FISSURA_APARENTE"));
    vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
    vi.mocked(revisarLote).mockImplementation(() => new Promise(() => {}));
    const user = userEvent.setup();
    const { container } = render(<VerificacaoScreen vistoriaId={10} />);
    await fotoCarregada();

    await user.click(screen.getByRole("button", { name: "Outra observação" }));
    await user.type(screen.getByRole("textbox"), "A parede foi pintada semana passada.");
    await user.click(screen.getByRole("button", { name: "Enviar" }));

    await waitFor(() => expect(revisarLote).toHaveBeenCalled());
    expect(Array.from(container.querySelectorAll(".chat-bubble--me"), (bolha) => bolha.textContent)).toEqual([
      "Outra observação: A parede foi pintada semana passada.",
    ]);
  });

  it("mantém opção de contexto adicional delimitado para tipo desconhecido", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComAchado("TIPO_NOVO"));
    vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
    render(<VerificacaoScreen vistoriaId={10} />);
    await fotoCarregada();
    expect(screen.getByRole("button", { name: "Confirmo" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Contestar" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Mais contexto" })).toBeDefined();
  });

  it.each(["UMIDADE_OU_MOFO_APARENTE", "FISSURA_APARENTE"])(
    "permite contestação com motivo próprio para %s",
    async (tipo) => {
      vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComAchado(tipo));
      vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
      vi.mocked(revisarLote).mockResolvedValue(vistoria());
      const user = userEvent.setup();
      render(<VerificacaoScreen vistoriaId={10} />);
      await fotoCarregada();

      await user.click(screen.getByRole("button", { name: "Contestar com motivo" }));
      await user.type(screen.getByRole("textbox"), "A foto mostra tinta, não o defeito indicado.");
      await user.click(screen.getByRole("button", { name: "Enviar" }));

      await waitFor(() =>
        expect(revisarLote).toHaveBeenCalledWith(10, {
          membros: [{ imagemId: 8, indiceAchado: 0 }],
          decisao: "CONTESTO",
          contexto: "A foto mostra tinta, não o defeito indicado.",
        })
      );
    }
  );

  it("ignora perguntaVerificacao do provider e usa a pergunta local da categoria (AD-014)", async () => {
    const result = vistoriaComAchado();
    result.analiseIa!.imagens[0].achados[0].perguntaVerificacao = "A mancha na parede da janela está úmida?";
    vi.mocked(buscarVistoria).mockResolvedValue(result);
    vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
    render(<VerificacaoScreen vistoriaId={10} />);

    expect(await screen.findByText("Confira no local o ponto marcado na foto. Você confirma o que a foto mostra?")).toBeDefined();
    expect(screen.queryByText("A mancha na parede da janela está úmida?")).toBeNull();
  });

  it("exibe mensagem e botão Ver relatório quando a revisão falha por relatório formalizado", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComAchado());
    vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-8");
    vi.mocked(revisarLote).mockRejectedValue(
      new ApiError({
        type: "urn:vistoria:problem:report-finalized",
        title: "Conflito",
        status: 409,
        detail: "Este relatório já foi formalizado e não pode mais ser alterado.",
      })
    );
    const user = userEvent.setup();
    render(<VerificacaoScreen vistoriaId={10} />);
    await fotoCarregada();

    await user.click(screen.getByRole("button", { name: "Confirmo" }));

    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      expect.stringContaining("Este relatório já foi formalizado")
    );
    const btnVerRelatorio = screen.getByRole("button", { name: "Ver relatório" });
    expect(btnVerRelatorio).toBeDefined();

    await user.click(btnVerRelatorio);
    expect(push).toHaveBeenCalledWith("/imovel/10/relatorio");
  });

  it("um apontamento com 4 membros gera uma pergunta, uma chamada revisarLote com os 4 membros e exibe 'Visto em 4 fotos'", async () => {
    const v = vistoria();
    v.apontamentos = [
      {
        id: "a-15-0",
        ambienteId: 5,
        ambienteNome: "Sala",
        elemento: "PORTA",
        defeito: "LASCA_FURO_AMASSADO",
        titulo: "Porta · lasca, furo ou amassado",
        gravidade: "ALTA",
        confianca: "ALTA",
        representante: { imagemId: 15, indiceAchado: 0 },
        membros: [
          { imagemId: 6, indiceAchado: 0 },
          { imagemId: 9, indiceAchado: 0 },
          { imagemId: 12, indiceAchado: 0 },
          { imagemId: 15, indiceAchado: 0 },
        ],
        fotos: [6, 9, 12, 15],
        respondido: false,
        decisao: null,
      },
    ];
    v.analiseIa = {
      version: 2,
      execucao: null,
      imagens: [
        {
          imagemId: 15,
          storagePath: null,
          identificadorAnalise: null,
          ambiente: { id: 5, nome: "Sala", categoria: "DETALHE" },
          resumoGeral: null,
          limitacoes: [],
          orientacaoNovaCaptura: null,
          qualidade: null,
          achados: [
            {
              indice: 0,
              criterio: null,
              area: "Porta",
              tipo: "LASCA_FURO_AMASSADO",
              evidencia: "visível",
              impacto: null,
              gravidade: "ALTA",
              gravidadeNormalizada: "ALTA",
              confianca: "ALTA",
              confiancaNormalizada: "ALTA",
              recomendacao: "Reparar",
              localizacao: "Folha da porta",
              mensagemGuiada: "Confira a lasca na porta.", descricao: "Confira a lasca na porta.",
              areaMarcada: null,
            },
          ],
        },
      ],
      ambientes: [],
      resultadoGeral: "NAO_APROVADO",
      motivoResultadoGeral: null,
    };

    vi.mocked(buscarVistoria).mockResolvedValue(v);
    vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto-15");
    vi.mocked(revisarLote).mockResolvedValue(v);

    const user = userEvent.setup();
    render(<VerificacaoScreen vistoriaId={10} />);

    // Gera UMA pergunta
    expect(await screen.findByText("Confira a lasca na porta.")).toBeDefined();
    // Exibe "Visto em 4 fotos"
    expect(await screen.findByText("Visto em 4 fotos")).toBeDefined();
    expect(screen.getByText("1/1")).toBeDefined();

    // Clica em Confirmo depois que a foto carregou
    await fotoCarregada();
    await user.click(screen.getByRole("button", { name: "Confirmo" }));

    // Gera UMA chamada revisarLote com os 4 membros
    await waitFor(() =>
      expect(revisarLote).toHaveBeenCalledWith(10, {
        membros: [
          { imagemId: 6, indiceAchado: 0 },
          { imagemId: 9, indiceAchado: 0 },
          { imagemId: 12, indiceAchado: 0 },
          { imagemId: 15, indiceAchado: 0 },
        ],
        decisao: "CONCORDO",
        contexto: undefined,
      })
    );
  });
});


const HASH = "a".repeat(64);
const COMPARACAO = "22222222-2222-4222-8222-222222222222";

function vistoriaComEsclarecimento(): VistoriaResponse {
  const result = vistoriaComAchado();
  const base = listarApontamentos(result)[0];
  // Representante mudou para a foto de detalhe (9); a origem canônica continua sendo a foto 8.
  result.analiseIa!.imagens.push({ ...result.analiseIa!.imagens[0], imagemId: 9 });
  result.analiseIa!.version = 3;
  result.analiseIa!.complementos = [{
    complementoId: COMPARACAO, origem: { imagemId: 8, indiceAchado: 0, analiseHash: HASH }, imagemDetalheId: 9, dispensado: false,
    correspondencia: "MESMA_REGIAO", resultado: "REFORCA_INDICIO", indicesAchadosRelacionados: [0], limitacoes: [], manifestacoesAnteriores: null,
  }];
  result.manifestacoes = [{
    imagemId: 8, indiceAchado: 0, decisao: "CONTESTO", contexto: "Achei que era sombra", tipoCorrigido: null, revisadoEm: "2026-10-14T09:00:00Z",
  }];
  result.apontamentos = [{
    ...base, id: "a-9-0", representante: { imagemId: 9, indiceAchado: 0 },
    membros: [{ imagemId: 8, indiceAchado: 0 }, { imagemId: 9, indiceAchado: 0 }], fotos: [8, 9], respondido: false, decisao: "CONTESTO",
    referenciaComplemento: { imagemId: 8, indiceAchado: 0, analiseHash: HASH }, complementoAtualId: COMPARACAO, ambienteId: 5,
  }];
  return result;
}

describe("VerificacaoScreen — esclarecimento por foto", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(buscarEvidenciaUrl).mockResolvedValue("blob:foto");
    vi.mocked(buscarCapacidadesCaptura).mockResolvedValue({ complementoFotografico: true });
  });

  it("oferece o detalhe do ponto só com a capacidade ligada; abrir e fechar não reabre nem envia", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComEsclarecimento());
    render(<VerificacaoScreen vistoriaId={10} />);
    await fotoCarregada();

    const abrir = await screen.findByRole("button", { name: "Fotografar o detalhe deste ponto" });
    fireEvent.click(abrir);
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Detalhe do ponto" })).getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByRole("dialog", { name: "Detalhe do ponto" })).toBeNull();
    expect(reabrirParaNovasFotos).not.toHaveBeenCalled();
    expect(enviarComplemento).not.toHaveBeenCalled();
  });

  it("sem capacidade do servidor não aparece o botão", async () => {
    vi.mocked(buscarCapacidadesCaptura).mockResolvedValue({ complementoFotografico: false });
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComEsclarecimento());
    render(<VerificacaoScreen vistoriaId={10} />);
    await fotoCarregada();
    await waitFor(() => expect(buscarCapacidadesCaptura).toHaveBeenCalled());

    expect(screen.queryByRole("button", { name: "Fotografar o detalhe deste ponto" })).toBeNull();
  });

  it("envio pela revisão leva à captura do ambiente certo, sem chamar a reabertura", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComEsclarecimento());
    vi.mocked(enviarComplemento).mockResolvedValue({
      id: COMPARACAO, solicitacaoId: "33333333-3333-4333-8333-333333333333", imagemDetalheId: 9, ambienteId: 5,
      origem: { imagemId: 8, indiceAchado: 0, analiseHash: HASH }, statusAnalise: "PENDENTE", indicesAchadosRelacionados: [],
      limitacoes: [], dataCriacao: "2026-10-14T10:00:00Z",
    });
    render(<VerificacaoScreen vistoriaId={10} />);
    await fotoCarregada();
    fireEvent.click(await screen.findByRole("button", { name: "Fotografar o detalhe deste ponto" }));
    await screen.findByRole("dialog", { name: "Detalhe do ponto" });

    fireEvent.change(screen.getByTestId("esclarecer-gallery-input"), {
      target: { files: [new File(["d"], "detalhe.jpg", { type: "image/jpeg" })] },
    });

    await waitFor(() => expect(push).toHaveBeenCalledWith(`/imovel/10/captura/5?complemento=${COMPARACAO}&retorno=VERIFICACAO`));
    expect(enviarComplemento).toHaveBeenCalledWith(10, expect.objectContaining({
      version: 2, ambienteId: 5, origem: { imagemId: 8, indiceAchado: 0, analiseHash: HASH },
    }), expect.any(Blob));
    expect(reabrirParaNovasFotos).not.toHaveBeenCalled();
  });

  it("mostra a resposta anterior como histórico e o resultado do detalhe; a nova resposta cita a comparação atual", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComEsclarecimento());
    vi.mocked(revisarLote).mockResolvedValue(vistoriaComEsclarecimento());
    render(<VerificacaoScreen vistoriaId={10} />);
    await fotoCarregada();

    expect(screen.getByText("Resposta anterior")).toBeDefined();
    expect(screen.getByText(/Achei que era sombra/)).toBeDefined();
    expect(screen.getByText("Resultado do detalhe")).toBeDefined();
    expect(screen.getByText(/O detalhe reforça o indício nas fotos/)).toBeDefined();
    expect(screen.queryByText(/Resposta registrada/)).toBeNull();
    // nenhuma resposta vem preselecionada pelo resultado da IA
    expect(document.querySelectorAll('[aria-pressed="true"]')).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: "Confirmo" }));

    await waitFor(() => expect(revisarLote).toHaveBeenCalledWith(10, expect.objectContaining({
      decisao: "CONCORDO", complementoId: COMPARACAO,
      membros: [{ imagemId: 8, indiceAchado: 0 }, { imagemId: 9, indiceAchado: 0 }],
    })));
  });

  it("sem comparação atual a resposta continua sendo 'Resposta registrada' e não envia complementoId", async () => {
    const result = vistoriaComAchado();
    result.apontamentos = [{ ...listarApontamentos(result)[0], respondido: true, decisao: "CONCORDO" }];
    result.manifestacoes = [{ imagemId: 8, indiceAchado: 0, decisao: "CONCORDO", contexto: null, tipoCorrigido: null, revisadoEm: "2026-10-14T09:00:00Z" }];
    vi.mocked(buscarVistoria).mockResolvedValue(result);
    vi.mocked(revisarLote).mockResolvedValue(result);
    render(<VerificacaoScreen vistoriaId={10} apontamentoId={result.apontamentos[0].id} />);
    await fotoCarregada();

    expect(screen.getByText(/Resposta registrada/)).toBeDefined();
    expect(screen.queryByText("Resposta anterior")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Confirmo" }));
    await waitFor(() => expect(revisarLote).toHaveBeenCalled());
    expect(vi.mocked(revisarLote).mock.calls[0][1].complementoId).toBeUndefined();
  });

  it("a origem da URL abre o apontamento certo mesmo com representante novo e outros pendentes", async () => {
    const result = vistoriaComEsclarecimento();
    const outro = { ...result.apontamentos![0], id: "a-1-0", representante: { imagemId: 1, indiceAchado: 0 }, membros: [{ imagemId: 1, indiceAchado: 0 }],
      fotos: [1], referenciaComplemento: { imagemId: 1, indiceAchado: 0, analiseHash: HASH }, complementoAtualId: null };
    result.apontamentos = [outro, result.apontamentos![0]];
    vi.mocked(buscarVistoria).mockResolvedValue(result);
    render(<VerificacaoScreen vistoriaId={10} origem={{ imagemId: 8, indiceAchado: 0 }} />);
    await fotoCarregada();

    expect(screen.getByText("Item 2 de 2 · Sala")).toBeDefined();
    expect(screen.getByText("Resposta anterior")).toBeDefined();
  });

  it("origem desconhecida volta ao fluxo normal em vez de mostrar erro", async () => {
    vi.mocked(buscarVistoria).mockResolvedValue(vistoriaComEsclarecimento());
    render(<VerificacaoScreen vistoriaId={10} origem={{ imagemId: 999, indiceAchado: 0 }} />);
    await fotoCarregada();

    expect(screen.queryByText("Apontamento não encontrado")).toBeNull();
    expect(screen.getByText("Item 1 de 1 · Sala")).toBeDefined();
  });
});
