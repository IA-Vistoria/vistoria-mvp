import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HomeScreen } from "./HomeScreen";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

vi.mock("@/lib/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth")>()),
  getSession: () => ({ nome: "Marcelo", perfil: "ROLE_CLIENTE" }),
}));

vi.mock("@/features/vistoria/vistoria-service", () => ({
  listarMinhasVistorias: vi.fn(),
}));

vi.mock("@/features/vistoria/calendario", () => ({
  baixarIcs: vi.fn(),
}));

import { baixarIcs } from "@/features/vistoria/calendario";
import { listarMinhasVistorias } from "@/features/vistoria/vistoria-service";
import type { VistoriaResponse } from "@/features/vistoria/types";

function vistoria(imagens: VistoriaResponse["imagens"]): VistoriaResponse {
  return {
    id: 10, version: 1, clienteId: 1, status: "EM_RASCUNHO", endereco: "Apto 704", tipoImovel: "APARTAMENTO",
    ambientes: [{ id: 5, tipo: "SALA", nome: "Sala", ordem: 0 }, { id: 6, tipo: "QUARTO", nome: "Quarto", ordem: 1 }],
    dataCriacao: "2026-10-08T10:00:00", dataConclusao: null, imagens, analiseIa: null, manifestacoes: [],
  };
}

type Pagina = Awaited<ReturnType<typeof listarMinhasVistorias>>;
function pagina(content: VistoriaResponse[], totalElementos = content.length, tamanho = 50): Pagina {
  return { content, pagina: 0, tamanho, totalElementos, totalPaginas: Math.max(1, Math.ceil(totalElementos / tamanho)) };
}

/** Simula a listagem por grupo: o servidor já filtra, ordena e conta (T15). */
function mockListagem(grupos: { andamento?: Pagina; agendadas?: Pagina; concluidas?: Pagina }) {
  vi.mocked(listarMinhasVistorias).mockImplementation(async (options) => {
    if (options?.grupo === "ANDAMENTO") return grupos.andamento ?? pagina([]);
    if (options?.grupo === "AGENDADA") return grupos.agendadas ?? pagina([]);
    return grupos.concluidas ?? pagina([], 0, 20);
  });
}

describe("HomeScreen — grupos contados no servidor (T15)", () => {
  beforeEach(() => {
    push.mockReset();
  });

  it("usa totais e próxima agendada do servidor, mesmo fora da primeira página de andamento", async () => {
    const andamento = Array.from({ length: 50 }, (_, i) => ({ ...vistoria([]), id: 1000 + i, endereco: `Andamento ${i}` }));
    const proxima = { ...vistoria([]), id: 9, endereco: "Agendada distante na lista", dataVistoria: "2099-01-10T13:00:00Z" };
    mockListagem({ andamento: pagina(andamento, 120), agendadas: pagina([proxima], 7) });
    render(<HomeScreen />);

    expect(await screen.findByRole("button", { name: "Ativas 120" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Agendadas 7" })).toBeDefined();
    expect(screen.getByRole("heading", { name: "Próxima agendada" })).toBeDefined();
    expect(screen.getByRole("button", { name: /Agendada distante na lista/ })).toBeDefined();
    expect(listarMinhasVistorias).toHaveBeenCalledWith({ grupo: "ANDAMENTO", page: 0, size: 50 });
    expect(listarMinhasVistorias).toHaveBeenCalledWith({ grupo: "AGENDADA", page: 0, size: 50 });
    expect(listarMinhasVistorias).not.toHaveBeenCalledWith(expect.objectContaining({ ativas: true }));
  });

  it("carregar mais em andamento mantém o total do servidor", async () => {
    const pagina0 = Array.from({ length: 50 }, (_, i) => ({ ...vistoria([]), id: 2000 + i, endereco: `Item ${i}` }));
    const pagina1 = [{ ...vistoria([]), id: 3000, endereco: "Item final" }];
    vi.mocked(listarMinhasVistorias).mockImplementation(async (options) => {
      if (options?.grupo === "ANDAMENTO") {
        return options.page === 0
          ? { content: pagina0, pagina: 0, tamanho: 50, totalElementos: 51, totalPaginas: 2 }
          : { content: pagina1, pagina: 1, tamanho: 50, totalElementos: 51, totalPaginas: 2 };
      }
      return pagina([], 0);
    });
    const user = userEvent.setup();
    render(<HomeScreen />);
    await user.click(await screen.findByRole("button", { name: "Carregar mais" }));
    expect(await screen.findByRole("button", { name: /Item final/ })).toBeDefined();
    expect(screen.getByRole("button", { name: "Ativas 51" })).toBeDefined();
  });
});

describe("HomeScreen", () => {
  beforeEach(() => {
    push.mockReset();
    vi.mocked(listarMinhasVistorias).mockResolvedValue({
      content: [],
      pagina: 0,
      tamanho: 10,
      totalElementos: 0,
      totalPaginas: 0,
    });
  });

  it("prioriza iniciar uma nova vistoria quando não há histórico", async () => {
    const user = userEvent.setup();
    render(<HomeScreen />);

    expect(await screen.findByRole("heading", { name: "Nenhuma vistoria ainda" })).toBeDefined();
    expect(screen.getByRole("heading", { name: "Oi, Marcelo" })).toBeDefined();
    expect(screen.queryByText("Como funciona")).toBeNull();
    await user.click(screen.getByRole("button", { name: /Nova vistoria/i }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/imovel/novo"));
    expect(screen.queryByRole("button", { name: "Ver uma vistoria de exemplo" })).toBeNull();
  });

  it("mostra contagens reais de ambientes com foto, sem percentual de progresso geral", async () => {
    vi.mocked(listarMinhasVistorias).mockResolvedValue({
      content: [vistoria([])], pagina: 0, tamanho: 10, totalElementos: 1, totalPaginas: 1,
    });
    const { unmount } = render(<HomeScreen />);
    expect(await screen.findByText("0/2")).toBeDefined();
    expect(screen.getByText("com foto")).toBeDefined();
    expect(screen.queryByText(/%/)).toBeNull();
    unmount();
    vi.mocked(listarMinhasVistorias).mockResolvedValue({
      content: [vistoria([{
        id: 8, ambienteId: 5, ambienteNome: "Sala", categoria: "VISAO_GERAL", protocoloItem: null,
        dataUpload: "2026-10-08T10:01:00", conteudoUrl: "/imagem/8", statusAnalise: "CONCLUIDA",
      }])], pagina: 0, tamanho: 10, totalElementos: 1, totalPaginas: 1,
    });
    render(<HomeScreen />);
    expect(await screen.findByText("1/2")).toBeDefined();
    expect(screen.queryByText(/%/)).toBeNull();
    expect(screen.getByRole("button", { name: /Apto 704/ })).toBeDefined();
  });

  it("filtra vistorias ativas e relatórios reais sem exibir agendamentos fictícios", async () => {
    vi.mocked(listarMinhasVistorias).mockImplementation(async (options) => {
      if (options?.grupo === "AGENDADA") return pagina([]);
      if (options?.grupo === "ANDAMENTO") {
        return {
          content: [vistoria([])],
          pagina: 0,
          tamanho: 50,
          totalElementos: 1,
          totalPaginas: 1,
        };
      }
      return {
        content: [{ ...vistoria([]), id: 11, endereco: "Casa concluída", status: "RELATORIO_DISPONIVEL" }],
        pagina: 0,
        tamanho: 20,
        totalElementos: 1,
        totalPaginas: 1,
      };
    });
    const user = userEvent.setup();
    render(<HomeScreen />);

    expect(await screen.findByRole("button", { name: /Apto 704/ })).toBeDefined();
    await user.click(screen.getByRole("button", { name: "Concluídas 1" }));
    expect(screen.getByRole("button", { name: "Agendadas 0" })).toBeDefined();
  });

  it("exibe cartão de Próxima agendada e lista de Agendadas quando há vistoria agendada futura", async () => {
    const futuraProxima = {
      ...vistoria([]),
      id: 201,
      endereco: "Apto 1102 · Vila Nova",
      dataVistoria: "2099-10-14T13:00:00Z",
    };
    const futuraDistante = {
      ...vistoria([]),
      id: 202,
      endereco: "Casa 4 · Jardins",
      dataVistoria: "2099-10-25T15:00:00Z",
    };
    const ativaNormal = {
      ...vistoria([]),
      id: 200,
      endereco: "Apto 704 · Em andamento",
      dataVistoria: null,
    };

    // O servidor separa os grupos e ordena as agendadas pela data mais próxima (T15).
    mockListagem({ andamento: pagina([ativaNormal]), agendadas: pagina([futuraProxima, futuraDistante]) });

    const user = userEvent.setup();
    render(<HomeScreen />);

    // Verifica chips
    expect(await screen.findByRole("button", { name: "Ativas 1" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Agendadas 2" })).toBeDefined();

    // Na aba Ativas, deve mostrar a ativa e a seção "Próxima agendada" com a mais próxima (Apto 1102)
    expect(screen.getByRole("heading", { name: "Próxima agendada" })).toBeDefined();
    const cartaoProxima = screen.getByRole("button", { name: /Apto 1102 · Vila Nova/ });
    expect(cartaoProxima).toBeDefined();

    await user.click(cartaoProxima);
    expect(push).toHaveBeenCalledWith("/imovel/201/ambientes");

    // Ao clicar na aba Agendadas, deve exibir as duas agendadas
    await user.click(screen.getByRole("button", { name: "Agendadas 2" }));
    expect(screen.getByRole("button", { name: /Casa 4 · Jardins/ })).toBeDefined();
    expect(screen.getByRole("button", { name: /Apto 1102 · Vila Nova/ })).toBeDefined();
  });

  it("mostra a data local de formalização na lista inicial", async () => {
    mockListagem({
      concluidas: pagina([{ ...vistoria([]), status: "RELATORIO_DISPONIVEL", dataConclusao: "2026-10-09T00:03:48" }], 1, 10),
    });
    render(<HomeScreen />);
    expect(await screen.findByText("Formalizado em 08/10/2026")).toBeDefined();
  });

  it("revisão sem apontamentos não se apresenta como conferida e mostra ambientes sem fotos", async () => {
    vi.mocked(listarMinhasVistorias).mockResolvedValue({
      content: [{
        ...vistoria([{
          id: 8, ambienteId: 5, ambienteNome: "Sala", categoria: "VISAO_GERAL", protocoloItem: null,
          dataUpload: "2026-10-08T10:01:00", conteudoUrl: "/imagem/8", statusAnalise: "CONCLUIDA",
        }]),
        status: "REVISAO_PENDENTE",
        apontamentos: [],
      }],
      pagina: 0, tamanho: 10, totalElementos: 1, totalPaginas: 1,
    });
    render(<HomeScreen />);
    expect(await screen.findByText("Nenhum apontamento para conferir · 1 ambiente sem fotos")).toBeDefined();
    expect(screen.queryByText(/Apontamentos conferidos/)).toBeNull();
  });

  it("chama de respostas registradas quando todos os apontamentos foram respondidos", async () => {
    vi.mocked(listarMinhasVistorias).mockResolvedValue({
      content: [{
        ...vistoria([
          { id: 8, ambienteId: 5, ambienteNome: "Sala", categoria: "VISAO_GERAL", protocoloItem: null,
            dataUpload: "2026-10-08T10:01:00", conteudoUrl: "/imagem/8", statusAnalise: "CONCLUIDA" },
          { id: 9, ambienteId: 6, ambienteNome: "Quarto", categoria: "VISAO_GERAL", protocoloItem: null,
            dataUpload: "2026-10-08T10:02:00", conteudoUrl: "/imagem/9", statusAnalise: "CONCLUIDA" },
        ]),
        status: "REVISAO_PENDENTE",
        apontamentos: [{
          id: "a-8-0", ambienteId: 5, ambienteNome: "Sala", elemento: "PORTA", defeito: "DANO_SUPERFICIAL",
          titulo: "Porta · dano superficial", gravidade: "MEDIA", confianca: "ALTA",
          representante: { imagemId: 8, indiceAchado: 0 }, membros: [{ imagemId: 8, indiceAchado: 0 }],
          fotos: [8], respondido: true, decisao: "CONCORDO",
        }],
      }],
      pagina: 0, tamanho: 10, totalElementos: 1, totalPaginas: 1,
    });
    render(<HomeScreen />);
    expect(await screen.findByText("Respostas registradas")).toBeDefined();
    expect(screen.queryByText(/Apontamentos conferidos/)).toBeNull();
  });

  it("conta apontamentos consolidados e ignora sujeira no progresso e resumo", async () => {
    const vistoriaComConsolidacao: VistoriaResponse = {
      ...vistoria([]),
      status: "REVISAO_PENDENTE",
      apontamentos: [
        {
          id: "a-1-0",
          ambienteId: 5,
          ambienteNome: "Sala",
          elemento: "PORTA",
          defeito: "DANO_SUPERFICIAL",
          titulo: "Porta · dano superficial",
          gravidade: "MEDIA",
          confianca: "ALTA",
          representante: { imagemId: 1, indiceAchado: 0 },
          membros: [
            { imagemId: 1, indiceAchado: 0 },
            { imagemId: 1, indiceAchado: 1 },
            { imagemId: 2, indiceAchado: 0 },
            { imagemId: 3, indiceAchado: 0 },
          ],
          fotos: [1, 2, 3],
          respondido: false,
          decisao: null,
        },
      ],
      limpezaPendente: [
        {
          ambienteId: 5,
          ambienteNome: "Sala",
          elementos: ["PISO_RODAPE", "PORTA"],
          membros: [{ imagemId: 4, indiceAchado: 0 }],
        },
      ],
    };
    vi.mocked(listarMinhasVistorias).mockResolvedValue({
      content: [vistoriaComConsolidacao],
      pagina: 0,
      tamanho: 10,
      totalElementos: 1,
      totalPaginas: 1,
    });
    render(<HomeScreen />);
    // RF-4: o anel já mostra 0/1; a linha de detalhe diz a próxima ação.
    expect(await screen.findByText(/^Conferir 1 apontamento/)).toBeDefined();
    expect(screen.queryByText(/4 de 4/)).toBeNull();
    expect(screen.queryByText(/5 de 5/)).toBeNull();
  });

  it("exibe todas as 12 vistorias ativas e suporta Carregar mais", async () => {
    const dozeVistorias: VistoriaResponse[] = Array.from({ length: 12 }, (_, i) => ({
      ...vistoria([]),
      id: 100 + i,
      endereco: `Apto ${100 + i}`,
    }));

    vi.mocked(listarMinhasVistorias).mockImplementation(async (options) => {
      if (options?.grupo === "AGENDADA") return pagina([]);
      if (options?.grupo === "ANDAMENTO") {
        const page = options.page ?? 0;
        if (page === 0) {
          return {
            content: dozeVistorias.slice(0, 10),
            pagina: 0,
            tamanho: 10,
            totalElementos: 12,
            totalPaginas: 2,
          };
        } else {
          return {
            content: dozeVistorias.slice(10, 12),
            pagina: 1,
            tamanho: 10,
            totalElementos: 12,
            totalPaginas: 2,
          };
        }
      }
      return { content: [], pagina: 0, tamanho: 20, totalElementos: 0, totalPaginas: 0 };
    });

    const user = userEvent.setup();
    render(<HomeScreen />);

    expect(await screen.findByRole("button", { name: "Ativas 12" })).toBeDefined();
    expect(screen.getByRole("button", { name: /Apto 100/ })).toBeDefined();
    expect(screen.getByRole("button", { name: /Apto 109/ })).toBeDefined();
    expect(screen.queryByRole("button", { name: /Apto 110/ })).toBeNull();

    const carregarMaisBtn = screen.getByRole("button", { name: "Carregar mais" });
    await user.click(carregarMaisBtn);

    expect(await screen.findByRole("button", { name: /Apto 110/ })).toBeDefined();
    expect(screen.getByRole("button", { name: /Apto 111/ })).toBeDefined();
    for (let i = 0; i < 12; i++) {
      expect(screen.getByRole("button", { name: new RegExp(`Apto ${100 + i}`) })).toBeDefined();
    }
  });

  it("mostra próximo ambiente a fotografar e avatar com link para perfil", async () => {
    vi.mocked(listarMinhasVistorias).mockResolvedValue({
      content: [vistoria([])], pagina: 0, tamanho: 10, totalElementos: 1, totalPaginas: 1,
    });
    render(<HomeScreen />);

    const linkPerfil = await screen.findByRole("link", { name: "Abrir perfil" });
    expect(linkPerfil.getAttribute("href")).toBe("/perfil");

    expect(screen.getByText("Próximo: Sala")).toBeDefined();
    expect(screen.queryByText(/Marcelo ·/)).toBeNull();
  });

  it("exibe botão de adicionar ao calendário no cartão de próxima agendada e dispara download", async () => {
    const user = userEvent.setup();
    const dataFutura = new Date(Date.now() + 86400000 * 2).toISOString();
    const vistoriaAgendada: VistoriaResponse = {
      ...vistoria([]),
      id: 99,
      endereco: "Rua das Flores 123",
      dataVistoria: dataFutura,
    };

    // O servidor devolve a agendada no grupo AGENDADA (T15).
    mockListagem({ agendadas: pagina([vistoriaAgendada]) });

    render(<HomeScreen />);
    const calBtn = await screen.findByRole("button", { name: "Adicionar ao calendário" });
    expect(calBtn).toBeDefined();

    await user.click(calBtn);
    expect(baixarIcs).toHaveBeenCalledWith({
      id: 99,
      endereco: "Rua das Flores 123",
      inicio: dataFutura,
    });
  });

  it("não calcula prazo individual nos cartões de vistorias concluídas", async () => {
    vi.mocked(listarMinhasVistorias).mockImplementation(async (options) => {
      if (options?.grupo === "AGENDADA") return pagina([]);
      if (options?.grupo === "ANDAMENTO") {
        return { content: [], pagina: 0, tamanho: 50, totalElementos: 0, totalPaginas: 0 };
      }
      return {
        content: [{
          ...vistoria([]),
          id: 11,
          endereco: "Casa concluída",
          status: "RELATORIO_DISPONIVEL",
          dataVistoria: "2099-10-15T13:30:00Z",
          dataConclusao: "2099-10-15T15:00:00Z",
        }],
        pagina: 0,
        tamanho: 20,
        totalElementos: 1,
        totalPaginas: 1,
      };
    });
    render(<HomeScreen />);

    expect(await screen.findByText("Casa concluída")).toBeDefined();
    expect(screen.queryByText(/Prazo para defeitos aparentes/)).toBeNull();
    expect(screen.queryByText(/encerrado/i)).toBeNull();
  });

  it("exibe mensagem e botão tentar novamente quando falha e recupera ao clicar", async () => {
    const user = userEvent.setup();
    let chamada = 0;
    vi.mocked(listarMinhasVistorias).mockImplementation(async () => {
      chamada++;
      if (chamada <= 2) {
        throw new Error("Erro de conexão");
      }
      return { content: [vistoria([])], pagina: 0, tamanho: 50, totalElementos: 1, totalPaginas: 1 };
    });

    render(<HomeScreen />);

    expect(await screen.findByRole("heading", { name: "Não foi possível carregar" })).toBeDefined();
    const tentarNovamenteBtn = screen.getByRole("button", { name: "Tentar novamente" });
    expect(tentarNovamenteBtn).toBeDefined();

    await user.click(tentarNovamenteBtn);

    expect(await screen.findByRole("button", { name: /Apto 704/ })).toBeDefined();
    expect(screen.queryByRole("heading", { name: "Não foi possível carregar" })).toBeNull();
  });
});

describe("HomeScreen — painel v3 (cor com significado)", () => {
  function apontamento(id: string, gravidade: "ALTA" | "MEDIA" | "BAIXA") {
    return {
      id, ambienteId: 5, ambienteNome: "Sala", elemento: "PAREDE_TETO", defeito: "UMIDADE",
      titulo: "Parede · umidade", gravidade, confianca: "ALTA" as const,
      representante: { imagemId: 1, indiceAchado: 0 }, membros: [{ imagemId: 1, indiceAchado: 0 }],
      fotos: [1], respondido: false, decisao: null,
    };
  }

  it("cartão em conferência mostra etiquetas por gravidade e omite as zeradas (V3-5)", async () => {
    mockListagem({
      andamento: pagina([{
        ...vistoria([]), status: "REVISAO_PENDENTE",
        apontamentos: [apontamento("a1", "ALTA"), apontamento("a2", "MEDIA"), apontamento("a3", "MEDIA")],
      }]),
    });
    render(<HomeScreen />);
    const cartao = await screen.findByRole("button", { name: /Apto 704/ });
    expect(cartao.querySelector(".etiqueta-gravidade--atencao")?.textContent).toBe("1 atenção");
    expect(cartao.querySelector(".etiqueta-gravidade--checar")?.textContent).toBe("2 checar");
    expect(cartao.querySelector(".etiqueta-gravidade--leve")).toBeNull();
  });

  it("os filtros viram blocos de número e seguem filtrando com aria-pressed (V3-4)", async () => {
    const user = userEvent.setup();
    mockListagem({ andamento: pagina([vistoria([])]), concluidas: pagina([], 3, 20) });
    render(<HomeScreen />);
    const ativas = await screen.findByRole("button", { name: "Ativas 1" });
    expect(ativas.getAttribute("aria-pressed")).toBe("true");
    expect(ativas.querySelector(".home-metric__numero")?.textContent).toBe("1");
    const concluidas = screen.getByRole("button", { name: "Concluídas 3" });
    await user.click(concluidas);
    expect(concluidas.getAttribute("aria-pressed")).toBe("true");
    expect(ativas.getAttribute("aria-pressed")).toBe("false");
  });

  it("o selo do cartão é um anel com a fração da etapa", async () => {
    mockListagem({
      andamento: pagina([vistoria([{
        id: 8, ambienteId: 5, ambienteNome: "Sala", categoria: "VISAO_GERAL", protocoloItem: null,
        dataUpload: "2026-10-08T10:01:00", conteudoUrl: "/imagem/8", statusAnalise: "CONCLUIDA",
      }])]),
    });
    render(<HomeScreen />);
    const cartao = await screen.findByRole("button", { name: /Apto 704/ });
    const anel = cartao.querySelector<HTMLElement>(".home-inspection-card__percent");
    expect(anel?.style.getPropertyValue("--progresso")).toBe("50%");
  });
});

describe("HomeScreen — revisão final (RF-4, F3, V7)", () => {
  function emConferencia(respondidos: boolean[]): VistoriaResponse {
    return {
      ...vistoria([]), status: "REVISAO_PENDENTE",
      apontamentos: respondidos.map((r, i) => ({
        id: `a-${i}`, ambienteId: 5, ambienteNome: "Sala", elemento: "PAREDES", defeito: "UMIDADE",
        titulo: "Parede · umidade", gravidade: "MEDIA" as const, confianca: "ALTA" as const,
        representante: { imagemId: 1, indiceAchado: i }, membros: [{ imagemId: 1, indiceAchado: i }],
        fotos: [1], respondido: r, decisao: r ? "CONCORDO" : null,
      })),
    };
  }

  it("conferência parcial diz quantos faltam, sem repetir a fração do anel", async () => {
    mockListagem({ andamento: pagina([emConferencia([true, false, false])]) });
    render(<HomeScreen />);
    expect(await screen.findByText(/^Faltam 2 apontamentos/)).toBeDefined();
    expect(screen.queryByText(/de 3 apontamentos conferidos/)).toBeNull();
  });

  it("saudação aponta o que falta conferir quando a lista está completa", async () => {
    mockListagem({ andamento: pagina([emConferencia([true, false, false]), { ...emConferencia([false]), id: 11 }]) });
    render(<HomeScreen />);
    expect(await screen.findByText("Você tem 3 apontamentos para conferir.")).toBeDefined();
  });

  it("cartão de vistoria tem seta indicando que abre", async () => {
    mockListagem({ andamento: pagina([vistoria([])]) });
    render(<HomeScreen />);
    const cartao = await screen.findByRole("button", { name: /Apto 704/ });
    expect(cartao.querySelector(".home-inspection-card__seta")).not.toBeNull();
  });
});

describe("HomeScreen — concluídas com gravidade (F2)", () => {
  it("cartão de relatório concluído mostra as etiquetas de gravidade", async () => {
    const user = userEvent.setup();
    const concluida = {
      ...vistoria([]), id: 30, endereco: "Casa Azul", status: "RELATORIO_DISPONIVEL" as const, dataConclusao: "2026-10-09T12:00:00",
      apontamentos: [{
        id: "a-1", ambienteId: 5, ambienteNome: "Sala", elemento: "PAREDES", defeito: "UMIDADE", titulo: "Parede · umidade",
        gravidade: "ALTA" as const, confianca: "ALTA" as const, representante: { imagemId: 1, indiceAchado: 0 },
        membros: [{ imagemId: 1, indiceAchado: 0 }], fotos: [1], respondido: true, decisao: "CONCORDO",
      }],
    };
    mockListagem({ andamento: pagina([vistoria([])]), concluidas: pagina([concluida], 1, 20) });
    render(<HomeScreen />);
    await user.click(await screen.findByRole("button", { name: "Concluídas 1" }));
    const cartao = screen.getByRole("button", { name: /Casa Azul/ });
    expect(cartao.querySelector(".etiqueta-gravidade--atencao")?.textContent).toBe("1 atenção");
  });
});

