"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { AsyncState } from "@/components/ui/async-state";
import { ApiError } from "@/lib/api";
import { baixarRelatorioPdf, buscarVistoria, concluirRelatorio } from "./vistoria-service";
import type { VistoriaResponse } from "./types";

interface RelatorioScreenProps {
  vistoriaId: number;
}

export function RelatorioScreen({ vistoriaId }: RelatorioScreenProps) {
  const router = useRouter();
  const [vistoria, setVistoria] = useState<VistoriaResponse | null>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [baixando, setBaixando] = useState(false);

  useEffect(() => {
    let active = true;
    buscarVistoria(vistoriaId)
      .then((result) => {
        if (active) setVistoria(result);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível carregar o relatório.");
      });
    return () => {
      active = false;
    };
  }, [vistoriaId]);

  if (error) {
    return (
      <main className="screen">
        <AsyncState role="alert" title="Não foi possível carregar" description={error} />
      </main>
    );
  }

  if (!vistoria) {
    return (
      <main className="screen">
        <AsyncState title="Carregando" description="Montando o relatório final…" />
      </main>
    );
  }

  const achados = (vistoria.analiseIa?.imagens ?? []).flatMap((img) => img.achados);
  const manifestacoesRespondidas = vistoria.manifestacoes.length;

  async function baixarPdf() {
    if (baixando) return;
    setBaixando(true);
    try {
      const blob = await baixarRelatorioPdf(vistoriaId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `vistoria-${vistoriaId}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (reason: unknown) {
      setToast(reason instanceof ApiError ? reason.problem.detail : "Não foi possível gerar o PDF agora.");
      setTimeout(() => setToast(""), 2200);
    } finally {
      setBaixando(false);
    }
  }

  async function formalizarRelatorio() {
    if (enviando || vistoria?.status === "RELATORIO_DISPONIVEL") return;
    setEnviando(true);
    try {
      const atualizado = await concluirRelatorio(vistoriaId);
      setVistoria(atualizado);
      setToast("Relatório formalizado e disponível para baixar.");
    } catch (reason: unknown) {
      setToast(reason instanceof ApiError ? reason.problem.detail : "Não foi possível formalizar o relatório agora.");
    } finally {
      setEnviando(false);
      setTimeout(() => setToast(""), 2200);
    }
  }

  return (
    <main className="screen">
      <header className="screen__header">
        <button className="back-button" onClick={() => router.push("/")} aria-label="Voltar">
          ‹
        </button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 700 }}>Relatório</div>
          <div style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>Etapa 4 de 4 · Formalizar</div>
        </div>
      </header>

      <div className="screen__body screen--canvas" style={{ padding: 16, gap: 12 }}>
        <div className="card--dark">
          <div style={{ position: "relative" }}>
            <div className="brand-mark__symbol" style={{ background: "#5EEAD4", color: "var(--ink)" }} aria-hidden="true">
              ✓
            </div>
            <h1 style={{ marginTop: 14, fontSize: 22, fontWeight: 800, letterSpacing: "-0.025em", lineHeight: 1.18 }}>
              {vistoria.status === "RELATORIO_DISPONIVEL" ? "Relatório formalizado" : "Análise pronta para revisão"}
            </h1>
            <p style={{ marginTop: 8, fontSize: 13.5, lineHeight: 1.55, color: "var(--dark-text-secondary)" }}>
              {vistoria.imagens.length} fotos, {achados.length} apontamentos e {manifestacoesRespondidas} manifestações
              registradas.
            </p>
          </div>
        </div>

        <div className="card">
          <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--text-secondary)" }}>
            Apontamentos
          </p>
          <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 10 }}>
            {achados.length === 0 ? (
              <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>Nenhum apontamento registrado nesta vistoria.</p>
            ) : (
              achados.map((achado, idx) => (
                <div key={`${achado.indice}-${idx}`} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                  <span style={{ flex: "0 0 auto", width: 18, height: 18, borderRadius: 6, background: "var(--danger-bg)", color: "var(--danger-text)", fontSize: 10, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", marginTop: 1 }}>
                    {idx + 1}
                  </span>
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>{achado.area || achado.tipo}</div>
                    <div style={{ marginTop: 2, fontSize: 12, color: "var(--text-secondary)" }}>{achado.descricao}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="card" style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ flex: "0 0 auto", width: 34, height: 34, borderRadius: 10, background: "var(--primary-light)", color: "var(--primary)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 800 }}>
            PDF
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13.5, fontWeight: 700 }}>Relatório em PDF</div>
            <div style={{ marginTop: 2, fontSize: 12, color: "var(--text-secondary)" }}>Gerado pelo servidor, com as fotos e os apontamentos.</div>
          </div>
          <button className="button button--secondary" style={{ width: "auto", padding: "8px 14px" }} disabled={baixando} onClick={baixarPdf}>
            {baixando ? "Gerando..." : "Baixar PDF"}
          </button>
        </div>
      </div>

      <div className="screen__footer">
        {vistoria.status === "RELATORIO_DISPONIVEL" ? (
          <button className="button button--primary" disabled>
            Relatório formalizado ✓
          </button>
        ) : (
          <button className="button button--primary" disabled={enviando} onClick={formalizarRelatorio}>
            {enviando ? "Formalizando..." : "Formalizar relatório"}
          </button>
        )}
        <button className="button button--secondary" onClick={() => router.push("/")}>
          Voltar ao início
        </button>
      </div>

      {toast ? <div className="toast">{toast}</div> : null}
    </main>
  );
}
