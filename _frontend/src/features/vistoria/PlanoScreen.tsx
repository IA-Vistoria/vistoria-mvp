"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { AsyncState } from "@/components/ui/async-state";
import { ApiError } from "@/lib/api";
import { buscarVistoria } from "./vistoria-service";
import type { VistoriaResponse } from "./types";

const PREP = [
  { t: "Celular carregado e com espaço", d: "São cerca de 50 fotos. Deixe pelo menos 2 GB livres." },
  { t: "Lanterna e trena", d: "Para cantos escuros e para medir o que estiver fora de esquadro." },
  { t: "Contrato e memorial descritivo", d: "Serve para comparar o acabamento entregue com o prometido." },
  { t: "Alguém para acompanhar", d: "Uma segunda pessoa abre torneiras e portas enquanto você fotografa." },
];

interface PlanoScreenProps {
  vistoriaId: number;
}

export function PlanoScreen({ vistoriaId }: PlanoScreenProps) {
  const router = useRouter();
  const [vistoria, setVistoria] = useState<VistoriaResponse | null>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  useEffect(() => {
    let active = true;
    buscarVistoria(vistoriaId)
      .then((result) => {
        if (active) setVistoria(result);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível carregar o plano.");
      });
    return () => {
      active = false;
    };
  }, [vistoriaId]);

  function saveForLater() {
    setToast("Vistoria salva. Você pode retomá-la pela página inicial.");
    setTimeout(() => router.push("/"), 1200);
  }

  if (error) {
    return (
      <main className="screen">
        <AsyncState role="alert" title="Não foi possível carregar o plano" description={error} />
      </main>
    );
  }

  if (!vistoria) {
    return (
      <main className="screen">
        <AsyncState title="Carregando" description="Montando o plano da sua vistoria…" />
      </main>
    );
  }

  return (
    <main className="screen">
      <header className="screen__header">
        <button className="back-button" onClick={() => router.back()} aria-label="Voltar">
          ‹
        </button>
        <span style={{ fontSize: 14, fontWeight: 700 }}>Plano da vistoria</span>
      </header>

      <div className="screen__body screen--canvas" style={{ padding: 16, gap: 14 }}>
        <div className="card">
          <h1 style={{ fontSize: 19, fontWeight: 800, letterSpacing: "-0.025em", lineHeight: 1.2 }}>
            {vistoria.ambientes.length} ambientes, cerca de 40 minutos
          </h1>
          <p style={{ marginTop: 8, fontSize: 13.5, lineHeight: 1.55, color: "var(--text-secondary)" }}>
            Este é o roteiro do dia da chave. Você fotografa, eu analiso, conferimos juntos no local e o relatório sai
            pronto.
          </p>
          <div style={{ marginTop: 14, display: "flex", flexWrap: "wrap", gap: 6 }}>
            {vistoria.ambientes.map((ambiente) => (
              <span
                key={ambiente.id}
                style={{ border: "1px solid var(--border)", background: "var(--surface)", borderRadius: 8, padding: "7px 11px", fontSize: 12.5, fontWeight: 600 }}
              >
                {ambiente.nome}
              </span>
            ))}
          </div>
        </div>

        <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--text-secondary)" }}>
          Leve com você
        </p>
        {PREP.map((item) => (
          <div key={item.t} className="card" style={{ display: "flex", gap: 11, alignItems: "flex-start" }}>
            <span style={{ flex: "0 0 auto", width: 6, height: 6, borderRadius: "50%", background: "var(--primary)", marginTop: 7 }} />
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 700 }}>{item.t}</div>
              <div style={{ marginTop: 2, fontSize: 12.5, lineHeight: 1.5, color: "var(--text-secondary)" }}>{item.d}</div>
            </div>
          </div>
        ))}

        <div style={{ background: "var(--warning-bg)", border: "1px solid var(--warning-border)", borderRadius: "var(--radius-lg)", padding: 14 }}>
          <p style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--warning-text)" }}>
            Importante
          </p>
          <p style={{ marginTop: 6, fontSize: 13, lineHeight: 1.55, color: "#7a4a06" }}>
            Não assine o termo de recebimento antes de terminar a vistoria. Depois da assinatura, o defeito vira
            despesa sua.
          </p>
        </div>
      </div>

      <div className="screen__footer">
        <button className="button button--primary" onClick={() => router.push(`/imovel/${vistoria.id}/ambientes`)}>
          Começar a vistoria agora
        </button>
        <button className="button button--secondary" onClick={saveForLater}>
          Salvar para o dia da chave
        </button>
      </div>

      {toast ? <div className="toast">{toast}</div> : null}
    </main>
  );
}
