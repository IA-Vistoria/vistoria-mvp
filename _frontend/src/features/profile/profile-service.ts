import { apiFetch } from "@/lib/api";
import type { AuthSession } from "@/lib/auth";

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

export interface TrocarSenhaRequest {
  senhaAtual: string;
  novaSenha: string;
}

export interface TrocarSenhaResponse {
  token: string;
  tipo: string;
  usuarioId: number;
  nome: string;
  perfil: AuthSession["perfil"];
  criadoAgora?: boolean;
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

export async function trocarSenha(dados: TrocarSenhaRequest): Promise<TrocarSenhaResponse> {
  return apiFetch<TrocarSenhaResponse>("/api/usuarios/me/senha", {
    method: "PUT",
    body: JSON.stringify(dados),
  });
}

export interface ExcluirContaRequest {
  confirmacao: string;
  senhaAtual?: string;
}

export async function excluirConta(dados: ExcluirContaRequest): Promise<void> {
  await apiFetch<void>("/api/usuarios/me", {
    method: "DELETE",
    body: JSON.stringify(dados),
  });
}
