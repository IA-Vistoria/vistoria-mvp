"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";

import { ApiError } from "@/lib/api";
import { setSession } from "@/lib/auth";
import { BrandMark } from "@/components/brand/BrandMark";
import { GoogleSignInButton } from "./GoogleSignInButton";
import { getPublicConfig, login, loginDemo, loginGoogle, register } from "./auth-service";
import { CampoSenha } from "@/components/ui/campo-senha";

interface AuthFormProps {
  mode: "login" | "register";
}

const subscribeLocation = () => () => undefined;

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const [googleClientId, setGoogleClientId] = useState("");
  const [googleConfigLoaded, setGoogleConfigLoaded] = useState(false);

  const isLogin = mode === "login";

  useEffect(() => {
    let active = true;
    getPublicConfig()
      .then((config) => {
        if (!active) return;
        if (isLogin) setDemoMode(config.demoMode);
        setGoogleClientId(config.googleClientId || "");
        setGoogleConfigLoaded(true);
      })
      .catch(() => {
        // O login por senha continua funcionando, mas a ausência de configuração
        // fica visível para não parecer uma funcionalidade removida.
        setGoogleConfigLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [isLogin]);

  async function handleGoogleCredential(idToken: string) {
    setError("");
    try {
      const { criadoAgora, ...session } = await loginGoogle(idToken);
      setSession(session);
      // Conta Google nova segue a mesma jornada de um cadastro (-> onboarding);
      // conta já existente volta pro fluxo normal de login (-> home).
      router.replace(criadoAgora ? "/onboarding" : "/");
    } catch (reason: unknown) {
      setError(
        reason instanceof ApiError
          ? reason.problem.detail
          : "Não foi possível entrar com o Google.",
      );
    }
  }

  async function handleDemoLogin() {
    if (demoBusy) return;
    setDemoBusy(true);
    setError("");
    try {
      const session = await loginDemo();
      setSession(session);
      // Mesma jornada de um cadastro novo (register -> /onboarding), não a
      // de um login comum (-> /) — a conta demo deve passar pela mesma
      // experiência de primeira vez que qualquer usuário novo teria.
      router.replace("/onboarding");
    } catch (reason: unknown) {
      setError(
        reason instanceof ApiError
          ? reason.problem.detail
          : "Não foi possível entrar com a conta demo.",
      );
      setDemoBusy(false);
    }
  }

  const isRegister = mode === "register";
  const expiredSession = useSyncExternalStore(
    subscribeLocation,
    () => new URLSearchParams(window.location.search).get("motivo") === "sessao-expirada",
    () => false,
  );
  const contaExcluida = useSyncExternalStore(
    subscribeLocation,
    () => new URLSearchParams(window.location.search).get("aviso") === "conta-excluida",
    () => false,
  );
  const notice = !isRegister && expiredSession
    ? "Sua sessão expirou. Entre novamente para continuar."
    : !isRegister && contaExcluida
    ? "Sua conta foi excluída."
    : "";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    setBusy(true);
    setError("");
    try {
      const session = isRegister
        ? await register({
            nome: nome.trim(),
            email: email.trim(),
            senha,
          })
        : await login({ email: email.trim(), senha });
      setSession(session);
      router.replace(isRegister ? "/onboarding" : "/");
    } catch (reason: unknown) {
      setSenha("");
      setError(
        reason instanceof ApiError
          ? reason.problem.detail
          : "Não foi possível concluir o acesso. Tente novamente.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="screen auth-screen">
      <div className="screen__body auth-screen__body" style={{ padding: "36px 24px 8px", gap: 0 }}>
        <BrandMark />

        {isRegister ? (
          <>
            <h1 style={{ marginTop: 22, fontSize: 28, fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1.1 }}>
              Crie sua conta
            </h1>
            <p style={{ marginTop: 10, fontSize: 14, lineHeight: 1.55, color: "var(--text-secondary)" }}>
              Comece a primeira vistoria do seu imóvel.
            </p>
          </>
        ) : (
          <>
            <h1 style={{ marginTop: 22, fontSize: 28, fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1.1 }}>
              Vistoria com
              {" "}<br />
              olho técnico.
            </h1>
          </>
        )}

        {notice || error ? (
          <div className="form-alert" role="alert" style={{ marginTop: 20 }}>
            {error || notice}
          </div>
        ) : null}

        <form
          id="auth-form"
          onSubmit={handleSubmit}
          style={{ marginTop: 26, display: "flex", flexDirection: "column", gap: 10 }}
        >
          {isRegister ? (
            <div className="field">
              <label htmlFor="auth-nome">Nome completo</label>
              <input
                id="auth-nome"
                autoComplete="name"
                required
                value={nome}
                onChange={(event) => setNome(event.target.value)}
              />
            </div>
          ) : null}

          <div className="field">
            <label htmlFor="auth-email">E-mail</label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="voce@exemplo.com"
            />
          </div>

          <div className="field">
            <label htmlFor="auth-senha">Senha</label>
            <CampoSenha
              id="auth-senha"
              autoComplete={isRegister ? "new-password" : "current-password"}
              minLength={8}
              required
              value={senha}
              onChange={(event) => setSenha(event.target.value)}
            />
            {isRegister ? <small>Use ao menos 8 caracteres.</small> : null}
          </div>

          {!isRegister ? (
            <span style={{ fontSize: 13, fontWeight: 600, color: "var(--primary)", marginTop: 2 }}>
              <Link href="/recuperar-senha" style={{ color: "inherit" }}>Esqueci minha senha</Link>
            </span>
          ) : null}
        </form>
      </div>

      <div className="screen__footer auth-screen__footer" style={{ borderTop: "none" }}>
        <button className="button button--primary" type="submit" form="auth-form" disabled={busy}>
          {busy ? "Aguarde..." : isRegister ? "Criar conta" : "Entrar"}
        </button>
        {googleConfigLoaded ? (
          <>
            <div className="auth-divider" aria-hidden="true"><span>ou</span></div>
            {googleClientId ? (
              <GoogleSignInButton
                clientId={googleClientId}
                text={isRegister ? "signup_with" : "continue_with"}
                onCredential={handleGoogleCredential}
                onError={setError}
              />
            ) : (
              <div className="auth-google-unavailable">
                <button type="button" className="button button--secondary" disabled>
                  Entrar com o Google
                </button>
                <p>Disponível quando o login Google estiver configurado.</p>
              </div>
            )}
          </>
        ) : null}
        <div className="auth-screen__other-actions">
          <Link className="auth-screen__switch" href={isRegister ? "/login" : "/register"}>
            {isRegister ? "Já tenho conta" : "Criar conta"}
          </Link>
          {!isRegister && demoMode ? (
            <button type="button" className="auth-screen__demo" disabled={demoBusy} onClick={handleDemoLogin}>
              {demoBusy ? "Entrando..." : "Entrar como demo"}
            </button>
          ) : null}
        </div>
        <div style={{ marginTop: 12, textAlign: "center" }}>
          <Link
            href="/privacidade"
            style={{ fontSize: 12, color: "var(--text-secondary)", textDecoration: "underline" }}
          >
            Política de privacidade
          </Link>
        </div>
      </div>
    </main>
  );
}
