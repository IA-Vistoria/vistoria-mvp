"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

import { ApiError } from "@/lib/api";
import { getPublicConfig, requestPasswordRecovery } from "@/features/auth/auth-service";
import { BrandMark } from "@/components/brand/BrandMark";

export default function RecuperarSenhaPage() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [indisponivel, setIndisponivel] = useState(false);
  const [emailSuporte, setEmailSuporte] = useState("");

  useEffect(() => {
    let active = true;
    getPublicConfig()
      .then((config) => {
        if (!active) return;
        if (config.recuperacaoSenhaDisponivel === false) {
          setIndisponivel(true);
        }
        if (config.emailSuporte) {
          setEmailSuporte(config.emailSuporte);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await requestPasswordRecovery(email.trim());
      setDone(true);
    } catch (err) {
      if (
        err instanceof ApiError &&
        err.problem?.type === "urn:vistoria:problem:password-recovery-unavailable"
      ) {
        setIndisponivel(true);
      } else {
        setError("Não foi possível processar a solicitação. Tente novamente.");
      }
    } finally {
      setBusy(false);
    }
  }

  function retry() {
    setDone(false);
    setError("");
  }

  return (
    <main className="screen password-recovery-screen">
      <div className="screen__body password-recovery-screen__body">
        <BrandMark />
        <h1>Recuperar senha</h1>
        <p className="password-recovery-screen__intro">Receba um link seguro para criar uma nova senha.</p>
        {indisponivel ? (
          <section className="password-recovery-screen__result" role="alert">
            <p>A recuperação de senha por e-mail está indisponível no momento.</p>
            {emailSuporte ? (
              <p>
                Fale com o suporte: <a href={`mailto:${emailSuporte}`}>{emailSuporte}</a>
              </p>
            ) : null}
          </section>
        ) : done ? (
          <section className="password-recovery-screen__result">
            <p role="status">
              Se existir uma conta local, enviaremos instruções para este e-mail.
            </p>
            <button type="button" className="button button--secondary" onClick={retry}>
              Enviar novamente
            </button>
          </section>
        ) : (
          <form className="password-recovery-screen__form" onSubmit={submit}>
            <label htmlFor="recovery-email">E-mail</label>
            <input
              id="recovery-email"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            {error ? <p className="form-alert" role="alert">{error}</p> : null}
            <button className="button button--primary" disabled={busy}>
              {busy ? "Enviando..." : "Enviar instruções"}
            </button>
          </form>
        )}
        <Link className="password-recovery-screen__back" href="/login">Voltar para o login</Link>
      </div>
    </main>
  );
}
