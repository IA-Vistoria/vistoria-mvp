import { apiFetch } from "@/lib/api";
import type { CriarVistoriaRequest, VistoriaResponse } from "./types";

export function criarVistoria(request: CriarVistoriaRequest): Promise<VistoriaResponse> {
  return apiFetch<VistoriaResponse>("/vistorias", {
    method: "POST",
    body: JSON.stringify(request),
  });
}

export function buscarVistoria(id: number): Promise<VistoriaResponse> {
  return apiFetch<VistoriaResponse>(`/vistorias/${id}`);
}
