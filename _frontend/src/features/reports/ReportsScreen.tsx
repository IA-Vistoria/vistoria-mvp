"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { AsyncState } from "@/components/ui/async-state";
import { TabBar } from "@/components/nav/TabBar";
import { ApiError } from "@/lib/api";
import { listarMinhasVistorias } from "@/features/vistoria/vistoria-service";
import type { VistoriaResponse, VistoriaStatus } from "@/features/vistoria/types";

const STATUS_CONCLUIDO: VistoriaStatus[] = ["RELATORIO_DISPONIVEL", "CONCLUIDA"];

export function ReportsScreen() {
  const router = useRouter();
  const [vistorias, setVistorias] = useState<VistoriaResponse[] | null>(null);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let active = true;
    listarMinhasVistorias({ size: 20 })
      .then((pagina) => {
        if (active) setVistorias(pagina.content.filter((v) => STATUS_CONCLUIDO.includes(v.status)));
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setErro(reason instanceof ApiError ? reason.problem.detail : "Não foi possível carregar seus relatórios.");
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="screen">
      <header className="screen__header" style={{ borderBottom: "1px solid var(--border)" }}>
        <h1 style={{ fontSize: 16, fontWeight: 800, letterSpacing: "-0.02em" }}>Relatórios</h1>
      </header>

      {erro ? (
        <AsyncState role="alert" title="Não foi possível carregar" description={erro} />
      ) : !vistorias ? (
        <AsyncState title="Carregando" description="Buscando seus relatórios…" />
      ) : vistorias.length === 0 ? (
        <div className="screen__body screen--canvas" style={{ padding: 16, gap: 10, alignItems: "center", justifyContent: "center", textAlign: "center" }}>
          <p style={{ fontSize: 14, fontWeight: 700 }}>Nenhum relatório ainda</p>
          <p style={{ fontSize: 13, lineHeight: 1.55, color: "var(--text-secondary)", maxWidth: 280 }}>
            Quando você concluir uma vistoria e enviar o relatório à construtora, ele aparece aqui.
          </p>
        </div>
      ) : (
        <div className="screen__body screen--canvas" style={{ padding: 16, gap: 10 }}>
          {vistorias.map((vistoria) => (
            <button
              key={vistoria.id}
              type="button"
              className="card"
              style={{ display: "flex", alignItems: "center", gap: 12, textAlign: "left", width: "100%" }}
              onClick={() => router.push(`/imovel/${vistoria.id}/relatorio`)}
            >
              <span style={{ flex: "0 0 auto", width: 34, height: 34, borderRadius: 10, background: "var(--primary-light)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 800, color: "var(--primary)" }}>
                PDF
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13.5, fontWeight: 700 }}>{vistoria.endereco}</div>
                <div style={{ marginTop: 2, fontSize: 12, color: "var(--text-secondary)" }}>
                  {vistoria.dataConclusao
                    ? `Concluído em ${new Date(vistoria.dataConclusao).toLocaleDateString("pt-BR")}`
                    : "Concluído"}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      <TabBar active="/relatorios" />
    </main>
  );
}
