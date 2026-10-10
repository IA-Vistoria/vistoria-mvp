import { apiFetch } from "@/lib/api";

export interface PerfilResponse {
  id: number;
  nome: string;
  email: string;
  provedorLogin: "LOCAL" | "GOOGLE";
  criadoEm: string;
}

export interface AtualizarPerfilRequest {
  nome: string;
}

export async function buscarPerfil(): Promise<PerfilResponse> {
  return apiFetch<PerfilResponse>("/api/usuarios/me");
}

export async function atualizarPerfil(dados: AtualizarPerfilRequest): Promise<PerfilResponse> {
  return apiFetch<PerfilResponse>("/api/usuarios/me", {
    method: "PUT",
    body: JSON.stringify(dados),
  });
}
