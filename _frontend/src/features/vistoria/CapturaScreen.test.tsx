import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CapturaScreen } from "./CapturaScreen";
import { buscarAnaliseImagem, buscarVistoria, enviarImagem } from "./vistoria-service";
import type { AchadoAnaliseImagem, ImagemAnaliseResponse, VistoriaResponse } from "./types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("./vistoria-service", () => ({
  buscarVistoria: vi.fn(),
  enviarImagem: vi.fn(),
  buscarAnaliseImagem: vi.fn(),
}));

const MENSAGEM_GENERICA = "Agora os cantos, rodapés, tomadas e o batente da porta.";

function vistoria(imagens: VistoriaResponse["imagens"] = []): VistoriaResponse {
  return {
    id: 10,
    version: 1,
    clienteId: 1,
    status: "EM_RASCUNHO",
    endereco: "Rua Teste",
    tipoImovel: "APARTAMENTO",
    ambientes: [{ id: 5, tipo: "SALA", nome: "Sala", ordem: 0 }],
    dataCriacao: "2026-01-01T00:00:00",
    dataConclusao: null,
    imagens,
    analiseIa: null,
    manifestacoes: [],
  };
}

function imagemVisaoGeral(id: number): VistoriaResponse["imagens"][number] {
  return {
    id,
    ambienteId: 5,
    ambienteNome: "Sala",
    categoria: "VISAO_GERAL",
    protocoloItem: null,
    dataUpload: "2026-01-01T00:00:00",
    conteudoUrl: `/conteudo/${id}`,
    statusAnalise: "CONCLUIDA",
  };
}

function respostaAnalise(achados: AchadoAnaliseImagem[] = []): ImagemAnaliseResponse {
  return { statusAnalise: "CONCLUIDA", resumoGeral: "resumo", achados };
}

async function enviarFotoDaVisaoGeral(vistoriaComFoto: VistoriaResponse) {
  vi.mocked(enviarImagem).mockResolvedValue(vistoriaComFoto);
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  const file = new File(["foto"], "foto.jpg", { type: "image/jpeg" });
  fireEvent.change(input, { target: { files: [file] } });
}

describe("CapturaScreen", () => {
  beforeEach(() => {
    vi.mocked(buscarVistoria).mockReset();
    vi.mocked(enviarImagem).mockReset();
    vi.mocked(buscarAnaliseImagem).mockReset();
    vi.mocked(buscarVistoria).mockResolvedValue(vistoria());
  });

  it("mostra a mensagem guiada da IA quando a visão geral tem achado relevante", async () => {
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    await screen.findByText(/Comece pela visão geral/);

    vi.mocked(buscarAnaliseImagem).mockResolvedValue(
      respostaAnalise([{
        indice: 0,
        tipo: "FISSURA_APARENTE",
        descricao: "descricao",
        gravidade: "ALTA",
        confianca: "ALTA",
        localizacao: null,
        mensagemGuiada: "Notei uma fissura, pode fotografar de perto?",
        areaMarcada: null,
      }]),
    );
    await enviarFotoDaVisaoGeral(vistoria([imagemVisaoGeral(100)]));

    expect(
      await screen.findByText("Notei uma fissura, pode fotografar de perto?", {}, { timeout: 3000 }),
    ).toBeDefined();
    expect(screen.queryByText(MENSAGEM_GENERICA)).toBeNull();
  });

  it("cai na instrução genérica quando a análise não encontra nada relevante", async () => {
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    await screen.findByText(/Comece pela visão geral/);

    vi.mocked(buscarAnaliseImagem).mockResolvedValue(respostaAnalise([]));
    await enviarFotoDaVisaoGeral(vistoria([imagemVisaoGeral(100)]));

    expect(await screen.findByText(MENSAGEM_GENERICA, {}, { timeout: 3000 })).toBeDefined();
  });

  it("cai na instrução genérica sem travar quando a consulta da análise falha", async () => {
    render(<CapturaScreen vistoriaId={10} ambienteId={5} />);
    await screen.findByText(/Comece pela visão geral/);

    vi.mocked(buscarAnaliseImagem).mockRejectedValue(new Error("falha de rede"));
    await enviarFotoDaVisaoGeral(vistoria([imagemVisaoGeral(100)]));

    expect(await screen.findByText(MENSAGEM_GENERICA, {}, { timeout: 3000 })).toBeDefined();
  });
});
