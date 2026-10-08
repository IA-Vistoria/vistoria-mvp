"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { ApiError } from "@/lib/api";
import { buscarVistoria, submeterVistoria } from "./vistoria-service";
import type { VistoriaResponse } from "./types";

const POLL_INTERVAL_MS = 2500;
// Com a análise incremental, o checklist às vezes fica pronto quase
// instantaneamente (fotos já analisadas durante a captura) — sem um tempo
// mínimo de tela, a transição parece um pulo/bug em vez de "terminou rápido".
const TEMPO_MINIMO_TELA_MS = 1600;

interface GerandoScreenProps {
  vistoriaId: number;
}

export function GerandoScreen({ vistoriaId }: GerandoScreenProps) {
  const router = useRouter();
  const [vistoria, setVistoria] = useState<VistoriaResponse | null>(null);
  const [error, setError] = useState("");
  const [retrying, setRetrying] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const stoppedRef = useRef(false);

  useEffect(() => {
    stoppedRef.current = false;
    const iniciadoEm = Date.now();

    async function irParaChecklistRespeitandoTempoMinimo() {
      const decorrido = Date.now() - iniciadoEm;
      const espera = Math.max(0, TEMPO_MINIMO_TELA_MS - decorrido);
      if (espera > 0) {
        await new Promise((resolve) => setTimeout(resolve, espera));
      }
      router.replace(`/imovel/${vistoriaId}/checklist`);
    }

    async function poll() {
      try {
        const result = await buscarVistoria(vistoriaId);
        if (stoppedRef.current) return;
        setVistoria(result);
        if (result.status === "REVISAO_PENDENTE" || result.status === "RELATORIO_DISPONIVEL") {
          stoppedRef.current = true;
          irParaChecklistRespeitandoTempoMinimo();
          return;
        }
        if (result.status === "FALHA_IA") {
          stoppedRef.current = true;
          setError("A análise não foi concluída. Você pode tentar novamente.");
          return;
        }
        if (result.status === "AGUARDANDO_IA") {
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
    };
  }, [vistoriaId, router, tentativa]);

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
      setTentativa((atual) => atual + 1);
      setRetrying(false);
    } catch (reason: unknown) {
      setError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível reenviar a vistoria para análise.");
      setRetrying(false);
    }
  }

  const imagens = vistoria?.imagens ?? [];
  const total = imagens.length;
  const concluidas = imagens.filter((img) => img.statusAnalise === "CONCLUIDA").length;
  const pct = error ? 100 : total === 0 ? 10 : Math.max(10, Math.round((concluidas / total) * 100));
  // Diferencia "ainda esperando a IA terminar" de "já processado, só montando
  // o documento final" — sem isso, a mensagem genérica não deixava claro que
  // o app estava mesmo aguardando a análise de fotos específicas.
  const aguardandoFotos = !error && total > 0 && concluidas < total;

  // Lista por ambiente, na ordem do roteiro, pra mostrar exatamente o que
  // falta em vez de um teatro de frases genéricas e desconectadas do real.
  const porAmbiente = (vistoria?.ambientes ?? []).map((ambiente) => {
    const fotos = imagens.filter((img) => img.ambienteId === ambiente.id);
    const status: "SEM_FOTO" | "PROCESSANDO" | "FALHOU" | "CONCLUIDA" =
      fotos.length === 0
        ? "SEM_FOTO"
        : fotos.some((img) => img.statusAnalise === "PROCESSANDO" || img.statusAnalise === "PENDENTE")
          ? "PROCESSANDO"
          : fotos.some((img) => img.statusAnalise === "FALHOU")
            ? "FALHOU"
            : "CONCLUIDA";
    return { ambiente, status };
  }).filter((item) => item.status !== "SEM_FOTO");

  return (
    <main className="screen screen--dark">
      <div className="screen__glow" style={{ width: 320, height: 320, top: 120, left: -80, background: "radial-gradient(circle, #0F766E, transparent 68%)", opacity: 0.85 }} />
      <div style={{ position: "relative", flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 28px" }}>
        <div className="brand-mark__symbol" aria-hidden="true">
          V
        </div>
        <h1 style={{ marginTop: 22, fontSize: 26, fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1.15 }}>
          {error ? "Não deu certo desta vez" : aguardandoFotos ? "Aguardando suas fotos" : "Montando seu checklist"}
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
          {error ? error : total === 0 ? "Preparando a análise…" : `${concluidas} de ${total} fotos analisadas`}
        </p>

        {!error && porAmbiente.length > 0 ? (
          <div style={{ marginTop: 18, display: "flex", flexDirection: "column", gap: 8 }}>
            {porAmbiente.map(({ ambiente, status }) => (
              <div key={ambiente.id} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ fontSize: 13 }} aria-hidden="true">
                  {status === "PROCESSANDO" ? "⏳" : status === "FALHOU" ? "⚠" : "✓"}
                </span>
                <span style={{ fontSize: 13, color: "var(--dark-text-secondary)" }}>
                  {ambiente.nome} — {status === "PROCESSANDO" ? "analisando" : status === "FALHOU" ? "vai tentar de novo" : "pronto"}
                </span>
              </div>
            ))}
          </div>
        ) : null}

        {error ? (
          <button className="button button--on-dark" style={{ marginTop: 20 }} disabled={retrying} onClick={tentarNovamente}>
            {retrying ? "Reenviando..." : "Tentar novamente"}
          </button>
        ) : null}
      </div>
    </main>
  );
}
