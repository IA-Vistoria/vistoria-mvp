import { apiFetch } from "@/lib/api";
import type { AuthSession, UserRole } from "@/lib/auth";

export interface LoginRequest {
  email: string;
  senha: string;
}

export interface RegisterRequest extends LoginRequest {
  nome: string;
  perfil: UserRole;
  crea?: string;
  codigoConvite?: string;
}

export function login(request: LoginRequest): Promise<AuthSession> {
  return apiFetch<AuthSession>("/auth/login", {
    method: "POST",
    auth: false,
    body: JSON.stringify(request),
  });
}

export function register(request: RegisterRequest): Promise<AuthSession> {
  return apiFetch<AuthSession>("/auth/register", {
    method: "POST",
    auth: false,
    body: JSON.stringify(request),
  });
}

export function loginDemo(): Promise<AuthSession> {
  return apiFetch<AuthSession>("/auth/demo-login", {
    method: "POST",
    auth: false,
  });
}

export interface GoogleLoginResponse extends AuthSession {
  // true só na primeira vez que essa conta Google loga — o front usa isso
  // pra seguir pro onboarding, igual um cadastro novo.
  criadoAgora: boolean;
}

export function loginGoogle(idToken: string): Promise<GoogleLoginResponse> {
  return apiFetch<GoogleLoginResponse>("/auth/google", {
    method: "POST",
    auth: false,
    body: JSON.stringify({ idToken }),
  });
}

export interface PublicConfig {
  demoMode: boolean;
  googleClientId?: string;
}

export function getPublicConfig(): Promise<PublicConfig> {
  return apiFetch<PublicConfig>("/config", { auth: false });
}
export function requestPasswordRecovery(email: string): Promise<void> { return apiFetch<void>("/auth/password-recovery-requests", {method:"POST", auth:false, body:JSON.stringify({email})}); }
export function resetPassword(token: string, senha: string): Promise<void> { return apiFetch<void>("/auth/password-resets", {method:"POST", auth:false, body:JSON.stringify({token, senha})}); }
