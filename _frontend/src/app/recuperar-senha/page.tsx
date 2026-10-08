"use client";
import Link from "next/link";
import { useState } from "react";

import { requestPasswordRecovery } from "@/features/auth/auth-service";

export default function RecuperarSenhaPage() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await requestPasswordRecovery(email.trim());
      setDone(true);
    } catch {
      setError("Não foi possível processar a solicitação. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  function retry() {
    setDone(false);
    setError("");
  }

  return (
    <main className="screen">
      <div className="screen__body" style={{ padding: "36px 24px" }}>
        <h1>Recuperar senha</h1>
        {done ? (
          <>
            <p role="status">
              Se existir uma conta local, enviaremos instruções para este e-mail.
            </p>
            <button type="button" className="button button--secondary" onClick={retry}>
              Enviar novamente
            </button>
          </>
        ) : (
          <form onSubmit={submit}>
            <label htmlFor="recovery-email">E-mail</label>
            <input
              id="recovery-email"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            {error ? <p role="alert">{error}</p> : null}
            <button className="button button--primary" disabled={busy}>
              {busy ? "Enviando..." : "Enviar instruções"}
            </button>
          </form>
        )}
        <Link href="/login">Voltar para o login</Link>
      </div>
    </main>
  );
}
