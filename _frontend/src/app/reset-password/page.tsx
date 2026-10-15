"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";

import { BrandMark } from "@/components/brand/BrandMark";
import { resetPassword } from "@/features/auth/auth-service";
import { CampoSenha } from "@/components/ui/campo-senha";

function Form() {
  const query = useSearchParams();
  const router = useRouter();
  const [senha, setSenha] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const token = typeof window !== "undefined"
    ? new URLSearchParams(window.location.hash.slice(1)).get("token") || ""
    : query.get("token") || "";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await resetPassword(token, senha);
      router.replace("/login");
    } catch {
      setError("Link inválido ou expirado. Solicite uma nova recuperação.");
      setBusy(false);
    }
  }

  // Sem token não há o que salvar: oferece um novo link em vez de pedir a senha.
  if (!token) {
    return (
      <main className="screen password-recovery-screen">
        <div className="screen__body password-recovery-screen__body">
          <BrandMark />
          <h1>Link inválido ou incompleto</h1>
          <p className="password-recovery-screen__intro">
            Abra o link mais recente enviado por e-mail ou peça um novo para redefinir sua senha.
          </p>
          <Link className="button button--primary" href="/recuperar-senha">Solicitar novo link</Link>
          <Link className="password-recovery-screen__back" href="/login">Voltar para o login</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="screen password-recovery-screen">
      <div className="screen__body password-recovery-screen__body">
        <BrandMark />
        <h1>Defina uma nova senha</h1>
        <p className="password-recovery-screen__intro">Escolha uma senha com pelo menos 8 caracteres.</p>
        <form className="password-recovery-screen__form" onSubmit={submit}>
          <label htmlFor="reset-password">Nova senha</label>
          <CampoSenha id="reset-password" autoComplete="new-password" minLength={8} required value={senha} onChange={(event) => setSenha(event.target.value)} />
          {error ? <p className="form-alert" role="alert">{error}</p> : null}
          <button className="button button--primary" disabled={busy}>
            {busy ? "Salvando..." : "Salvar senha"}
          </button>
        </form>
        <a className="password-recovery-screen__back" href="/login">Voltar para o login</a>
      </div>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<main className="screen password-recovery-screen"><p>Carregando...</p></main>}>
      <Form />
    </Suspense>
  );
}
