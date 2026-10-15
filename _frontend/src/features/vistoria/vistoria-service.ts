import { apiFetch, fetchEvidenceBlob } from "@/lib/api";
import type {
  CapacidadesCaptura,
  CategoriaEvidencia,
  ComplementoFotografico,
  ReferenciaAchado,
  CriarVistoriaRequest,
  DecisaoRevisao,
  ImagemAnaliseResponse,
  PaginaResponse,
  AtualizarRoteiroRequest,
  VistoriaResponse,
  VistoriaStatus,
} from "./types";

export function criarVistoria(request: CriarVistoriaRequest): Promise<VistoriaResponse> {
  return apiFetch<VistoriaResponse>("/vistorias", {
    method: "POST",
    body: JSON.stringify(request),
  });
}

export function buscarVistoria(id: number): Promise<VistoriaResponse> {
  return apiFetch<VistoriaResponse>(`/vistorias/${id}`);
}

export function atualizarRoteiro(
  vistoriaId: number,
  request: AtualizarRoteiroRequest,
): Promise<VistoriaResponse> {
  return apiFetch<VistoriaResponse>(`/vistorias/${vistoriaId}/roteiro`, {
    method: "PUT",
    body: JSON.stringify(request),
  });
}

export type GrupoListagem = "ANDAMENTO" | "AGENDADA";

export function listarMinhasVistorias(options: {
  status?: VistoriaStatus;
  ativas?: boolean;
  /** Grupo filtrado, ordenado e contado no servidor; não combina com status/ativas. */
  grupo?: GrupoListagem;
  page?: number;
  size?: number;
} = {}): Promise<PaginaResponse<VistoriaResponse>> {
  const params = new URLSearchParams();
  if (options.status) params.set("status", options.status);
  if (options.ativas) params.set("ativas", "true");
  if (options.grupo) params.set("grupo", options.grupo);
  params.set("page", String(options.page ?? 0));
  params.set("size", String(options.size ?? 5));
  return apiFetch<PaginaResponse<VistoriaResponse>>(`/vistorias/minhas?${params.toString()}`);
}

export function enviarImagem(
  vistoriaId: number,
  ambienteId: number,
  categoria: CategoriaEvidencia,
  file: File | Blob,
  elementoAlvo?: string | null,
): Promise<VistoriaResponse> {
  const body = new FormData();
  body.append("file", file, file instanceof File ? file.name : `${categoria}.jpg`);
  const params = new URLSearchParams({
    ambienteId: String(ambienteId),
    categoria,
  });
  if (elementoAlvo?.trim()) {
    params.set("elementoAlvo", elementoAlvo.trim().toUpperCase());
  }
  return apiFetch<VistoriaResponse>(
    `/vistorias/${vistoriaId}/imagens?${params.toString()}`,
    { method: "POST", body },
  );
}

export function dispensarElementos(
  vistoriaId: number,
  ambienteId: number,
  elementos: string[],
): Promise<VistoriaResponse> {
  return apiFetch<VistoriaResponse>(
    `/vistorias/${vistoriaId}/ambientes/${ambienteId}/elementos-dispensados`,
    {
      method: "PUT",
      body: JSON.stringify({ elementos }),
    },
  );
}

export function submeterVistoria(vistoriaId: number, permitirParcial = false): Promise<VistoriaResponse> {
  return apiFetch<VistoriaResponse>(
    `/vistorias/${vistoriaId}/submeter?permitirParcial=${permitirParcial}`,
    { method: "POST" },
  );
}

export interface RevisarAchadoRequest {
  imagemId: number;
  indiceAchado: number;
  decisao: DecisaoRevisao;
  contexto?: string;
  complementoId?: string | null;
}

export function revisarAchado(vistoriaId: number, request: RevisarAchadoRequest): Promise<VistoriaResponse> {
  return apiFetch<VistoriaResponse>(`/vistorias/${vistoriaId}/revisao`, {
    method: "PUT",
    body: JSON.stringify(request),
  });
}

export interface RevisarLoteRequest {
  membros: { imagemId: number; indiceAchado: number }[];
  decisao: DecisaoRevisao;
  contexto?: string | null;
  tipoCorrigido?: string | null;
  complementoId?: string | null;
}

export function revisarLote(vistoriaId: number, request: RevisarLoteRequest): Promise<VistoriaResponse> {
  return apiFetch<VistoriaResponse>(`/vistorias/${vistoriaId}/revisao/lote`, {
    method: "PUT",
    body: JSON.stringify(request),
  });
}

export function concluirRelatorio(vistoriaId: number): Promise<VistoriaResponse> {
  return apiFetch<VistoriaResponse>(`/vistorias/${vistoriaId}/relatorio`, { method: "POST" });
}

export function reabrirParaNovasFotos(vistoriaId: number): Promise<VistoriaResponse> {
  return apiFetch<VistoriaResponse>(`/vistorias/${vistoriaId}/reabrir`, { method: "POST" });
}

export function buscarAnaliseImagem(vistoriaId: number, imagemId: number): Promise<ImagemAnaliseResponse> {
  return apiFetch<ImagemAnaliseResponse>(`/vistorias/${vistoriaId}/imagens/${imagemId}/analise`);
}

export interface AnaliseAmbienteItem {
  imagemId: number;
  analise: ImagemAnaliseResponse;
}

export function buscarAnalisesAmbiente(vistoriaId: number, ambienteId: number): Promise<AnaliseAmbienteItem[]> {
  return apiFetch<AnaliseAmbienteItem[]>(`/vistorias/${vistoriaId}/ambientes/${ambienteId}/analises`);
}

export function removerImagem(vistoriaId: number, imagemId: number): Promise<void> {
  return apiFetch<void>(`/vistorias/${vistoriaId}/imagens/${imagemId}`, { method: "DELETE" });
}

export function reanalisarImagem(vistoriaId: number, imagemId: number): Promise<ImagemAnaliseResponse> {
  return apiFetch<ImagemAnaliseResponse>(`/vistorias/${vistoriaId}/imagens/${imagemId}/reanalise`, { method: "POST" });
}

export function buscarEvidenciaUrl(vistoriaId: number, imagemId: number): Promise<string> {
  return fetchEvidenceBlob(`/vistorias/${vistoriaId}/imagens/${imagemId}/conteudo`).then((blob) =>
    URL.createObjectURL(blob),
  );
}

export function baixarRelatorioPdf(vistoriaId: number): Promise<Blob> {
  return fetchEvidenceBlob(`/vistorias/${vistoriaId}/relatorio/pdf`);
}

export function excluirVistoria(vistoriaId: number): Promise<void> {
  return apiFetch<void>(`/vistorias/${vistoriaId}`, { method: "DELETE" });
}

export interface AlterarDadosRequest {
  version: number;
  endereco: string;
  dataVistoria?: string | null;
}

export function alterarDadosVistoria(
  vistoriaId: number,
  request: AlterarDadosRequest,
): Promise<VistoriaResponse> {
  return apiFetch<VistoriaResponse>(`/vistorias/${vistoriaId}/dados`, {
    method: "PUT",
    body: JSON.stringify(request),
  });
}

export interface EnviarComplementoCommand {
  ambienteId: number;
  origem: ReferenciaAchado;
  /** Versão da vistoria vista pela pessoa; o servidor recusa se ficou desatualizada. */
  version: number;
  /** Chave de idempotência da tentativa; só muda quando o arquivo ou o ponto mudam. */
  solicitacaoId: string;
}

/**
 * Um único arquivo vinculado a um ponto. O servidor define categoria e alvo; o cliente
 * nunca envia caminho, proprietário nem categoria.
 */
export function enviarComplemento(
  vistoriaId: number,
  command: EnviarComplementoCommand,
  file: File | Blob,
): Promise<ComplementoFotografico> {
  const body = new FormData();
  body.append("file", file, file instanceof File ? file.name : "detalhe.jpg");
  body.append("ambienteId", String(command.ambienteId));
  body.append("imagemOrigemId", String(command.origem.imagemId));
  body.append("indiceAchado", String(command.origem.indiceAchado));
  body.append("analiseHash", command.origem.analiseHash);
  body.append("version", String(command.version));
  body.append("solicitacaoId", command.solicitacaoId);
  return apiFetch<ComplementoFotografico>(`/vistorias/${vistoriaId}/complementos`, { method: "POST", body });
}

function statusDoErro(erro: unknown): number | null {
  if (typeof erro === "object" && erro !== null && "problem" in erro) {
    const problema = (erro as { problem?: { status?: unknown } }).problem;
    return typeof problema?.status === "number" ? problema.status : null;
  }
  return null;
}

/** Backend sem o recurso (404/405) devolve lista vazia; qualquer outro erro continua sendo erro. */
export async function listarComplementos(vistoriaId: number): Promise<ComplementoFotografico[]> {
  try {
    const lista = await apiFetch<unknown>(`/vistorias/${vistoriaId}/complementos`);
    return Array.isArray(lista) ? (lista as ComplementoFotografico[]) : [];
  } catch (erro) {
    const status = statusDoErro(erro);
    if (status === 404 || status === 405) return [];
    throw erro;
  }
}

export function buscarComplemento(vistoriaId: number, id: string): Promise<ComplementoFotografico> {
  return apiFetch<ComplementoFotografico>(`/vistorias/${vistoriaId}/complementos/${id}`);
}

/** Reconcilia uma tentativa cuja resposta se perdeu: procura pelo UUID antes de reenviar. */
export async function buscarComplementoPorSolicitacao(
  vistoriaId: number,
  solicitacaoId: string,
): Promise<ComplementoFotografico | null> {
  const lista = await listarComplementos(vistoriaId);
  return lista.find((item) => item.solicitacaoId === solicitacaoId) ?? null;
}

export function reanalisarComplemento(vistoriaId: number, id: string): Promise<ComplementoFotografico> {
  return apiFetch<ComplementoFotografico>(`/vistorias/${vistoriaId}/complementos/${id}/reanalise`, { method: "POST" });
}

export function dispensarComplemento(vistoriaId: number, id: string, version: number): Promise<ComplementoFotografico> {
  return apiFetch<ComplementoFotografico>(`/vistorias/${vistoriaId}/complementos/${id}/dispensa`, {
    method: "PUT",
    body: JSON.stringify({ version }),
  });
}

/** Capacidade desconhecida (ausente, recusada, malformada) vale como indisponível: nada de upload comum no lugar. */
export async function buscarCapacidadesCaptura(vistoriaId: number): Promise<CapacidadesCaptura> {
  try {
    const capacidades = await apiFetch<unknown>(`/vistorias/${vistoriaId}/capacidades`);
    const valor = (capacidades as { complementoFotografico?: unknown } | null)?.complementoFotografico;
    return { complementoFotografico: valor === true };
  } catch {
    return { complementoFotografico: false };
  }
}
