import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ChecklistScreen } from "./ChecklistScreen";
import { buscarVistoria } from "./vistoria-service";
import type { VistoriaResponse } from "./types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("./vistoria-service", () => ({ buscarVistoria: vi.fn(), reabrirParaNovasFotos: vi.fn() }));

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

describe("ChecklistScreen", () => {
  beforeEach(() => vi.mocked(buscarVistoria).mockResolvedValue(vistoria()));

  it("apresenta o checklist no painel visual v1", async () => {
    render(<ChecklistScreen vistoriaId={10} />);
    expect(await screen.findByRole("heading", { name: "Checklist da vistoria" })).toBeDefined();
    expect(screen.getByText("1 ponto para conferir")).toBeDefined();
    expect(screen.getByText("Mancha de umidade")).toBeDefined();
  });
});
