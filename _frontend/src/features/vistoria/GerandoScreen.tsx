"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { ApiError } from "@/lib/api";
import { buscarVistoria, submeterVistoria } from "./vistoria-service";

const STEPS = [
  "Analisando as fotos enviadas",
  "Identificando ambientes e acabamentos",
  "Cruzando com a NBR 15.575",
  "Escrevendo as instruções de verificação",
];

const POLL_INTERVAL_MS = 2500;

interface GerandoScreenProps {
  vistoriaId: number;
}

export function GerandoScreen({ vistoriaId }: GerandoScreenProps) {
  const router = useRouter();
  const [stepIndex, setStepIndex] = useState(0);
  const [error, setError] = useState("");
  const [retrying, setRetrying] = useState(false);
  const stoppedRef = useRef(false);

  useEffect(() => {
    stoppedRef.current = false;
    const stepTimer = setInterval(() => {
      setStepIndex((current) => Math.min(current + 1, STEPS.length - 1));
    }, 2200);

    async function poll() {
      try {
        const vistoria = await buscarVistoria(vistoriaId);
        if (stoppedRef.current) return;
        if (vistoria.status === "REVISAO_PENDENTE" || vistoria.status === "RELATORIO_DISPONIVEL") {
          stoppedRef.current = true;
          router.replace(`/imovel/${vistoriaId}/checklist`);
          return;
        }
        if (vistoria.status === "FALHA_IA") {
          stoppedRef.current = true;
          setError("A análise não foi concluída. Você pode tentar novamente.");
          return;
        }
        if (vistoria.status === "AGUARDANDO_IA") {
          setTimeout(poll, POLL_INTERVAL_MS);
        }
      } catch (reason: unknown) {
        if (stoppedRef.current) return;
        setError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível consultar o andamento da análise.");
      }
    }
    poll();

    return () => {
      stoppedRef.current = true;
      clearInterval(stepTimer);
    };
  }, [vistoriaId, router]);

  async function tentarNovamente() {
    setRetrying(true);
    setError("");
    try {
      // permitirParcial=true sempre: se a vistoria já estava completa, não
      // muda nada (a checagem passa de qualquer forma); se foi submetida
      // parcialmente da primeira vez, preserva essa decisão em vez de
      // reimpor a checagem de ambientes completos que o usuário já
      // conscientemente pulou — sem isso, o retry falha pra sempre com o
      // mesmo IncompleteInspectionException.
      await submeterVistoria(vistoriaId, true);
      stoppedRef.current = false;
      setStepIndex(0);
      setRetrying(false);
    } catch (reason: unknown) {
      setError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível reenviar a vistoria para análise.");
      setRetrying(false);
    }
  }

  const pct = error ? 100 : 10 + stepIndex * 26;

  return (
    <main className="screen screen--dark">
      <div className="screen__glow" style={{ width: 320, height: 320, top: 120, left: -80, background: "radial-gradient(circle, #0F766E, transparent 68%)", opacity: 0.85 }} />
      <div style={{ position: "relative", flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 28px" }}>
        <div className="brand-mark__symbol" aria-hidden="true">
          V
        </div>
        <h1 style={{ marginTop: 22, fontSize: 26, fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1.15 }}>
          {error ? "Não deu certo desta vez" : "Montando seu checklist"}
        </h1>
        <div style={{ marginTop: 20, height: 6, borderRadius: 999, background: "rgba(255,255,255,.14)", overflow: "hidden" }}>
          <div
            style={{
              height: "100%",
              borderRadius: 999,
              background: "linear-gradient(90deg, #5EEAD4, #fff)",
              transition: "width .8s cubic-bezier(.4,0,.2,1)",
              width: `${pct}%`,
            }}
          />
        </div>
        <p style={{ marginTop: 14, fontSize: 14, color: "var(--dark-text-secondary)" }}>
          {error || STEPS[stepIndex]}
        </p>
        {error ? (
          <button className="button button--on-dark" style={{ marginTop: 20 }} disabled={retrying} onClick={tentarNovamente}>
            {retrying ? "Reenviando..." : "Tentar novamente"}
          </button>
        ) : null}
      </div>
    </main>
  );
}
