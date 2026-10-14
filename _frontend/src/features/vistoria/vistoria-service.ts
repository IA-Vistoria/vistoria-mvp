import { apiFetch, fetchEvidenceBlob } from "@/lib/api";
import type {
  CategoriaEvidencia,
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
