import { apiFetch, fetchEvidenceBlob } from "@/lib/api";
import type { CategoriaEvidencia, CriarVistoriaRequest, DecisaoRevisao, VistoriaResponse } from "./types";

export function criarVistoria(request: CriarVistoriaRequest): Promise<VistoriaResponse> {
  return apiFetch<VistoriaResponse>("/vistorias", {
    method: "POST",
    body: JSON.stringify(request),
  });
}

export function buscarVistoria(id: number): Promise<VistoriaResponse> {
  return apiFetch<VistoriaResponse>(`/vistorias/${id}`);
}

export function enviarImagem(
  vistoriaId: number,
  ambienteId: number,
  categoria: CategoriaEvidencia,
  file: File | Blob,
): Promise<VistoriaResponse> {
  const body = new FormData();
  body.append("file", file, file instanceof File ? file.name : `${categoria}.jpg`);
  return apiFetch<VistoriaResponse>(
    `/vistorias/${vistoriaId}/imagens?ambienteId=${ambienteId}&categoria=${categoria}`,
    { method: "POST", body },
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

export function concluirRelatorio(vistoriaId: number): Promise<VistoriaResponse> {
  return apiFetch<VistoriaResponse>(`/vistorias/${vistoriaId}/relatorio`, { method: "POST" });
}

export function buscarEvidenciaUrl(vistoriaId: number, imagemId: number): Promise<string> {
  return fetchEvidenceBlob(`/vistorias/${vistoriaId}/imagens/${imagemId}/conteudo`).then((blob) =>
    URL.createObjectURL(blob),
  );
}
