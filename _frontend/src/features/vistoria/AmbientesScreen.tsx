"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { AsyncState } from "@/components/ui/async-state";
import { ApiError } from "@/lib/api";
import { CameraPermissionSheet } from "./CameraPermissionSheet";
import { grantCameraPermission, hasCameraPermission } from "./camera-permission";
import { buscarVistoria, submeterVistoria } from "./vistoria-service";
import type { AmbienteVistoria, VistoriaResponse } from "./types";

interface AmbientesScreenProps {
  vistoriaId: number;
}

export function AmbientesScreen({ vistoriaId }: AmbientesScreenProps) {
  const router = useRouter();
  const [vistoria, setVistoria] = useState<VistoriaResponse | null>(null);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pendingRoom, setPendingRoom] = useState<AmbienteVistoria | null>(null);

  useEffect(() => {
    let active = true;
    buscarVistoria(vistoriaId)
      .then((result) => {
        if (active) setVistoria(result);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setLoadError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível carregar os ambientes.");
      });
    return () => {
      active = false;
    };
  }, [vistoriaId]);

  // Enquanto alguma foto ainda está sendo analisada em segundo plano (gatilho
  // disparado no upload), atualiza a tela sozinha pra mostrar o progresso
  // real sem a pessoa precisar sair e voltar. Depende só do booleano (não do
  // objeto vistoria inteiro) pra não recriar o intervalo a cada tick.
  const imagensEmAndamento = vistoria?.imagens.filter(
    (img) => img.statusAnalise === "PROCESSANDO" || img.statusAnalise === "PENDENTE",
  ).length ?? 0;
  const emAndamento = imagensEmAndamento > 0;

  useEffect(() => {
    if (!emAndamento) return;
    let active = true;
    const timer = setInterval(() => {
      buscarVistoria(vistoriaId).then((result) => {
        if (active) setVistoria(result);
      }).catch(() => {
        // Falha de rede num polling silencioso não precisa virar erro na tela.
      });
    }, 4000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [vistoriaId, emAndamento]);

  if (loadError) {
    return (
      <main className="screen">
        <AsyncState role="alert" title="Não foi possível carregar" description={loadError} />
      </main>
    );
  }

  if (!vistoria) {
    return (
      <main className="screen">
        <AsyncState title="Carregando" description="Buscando o roteiro da sua vistoria…" />
      </main>
    );
  }

  const fotosVisaoGeral = (ambienteId: number) =>
    vistoria.imagens.filter((img) => img.ambienteId === ambienteId && img.categoria === "VISAO_GERAL").length;
  const totalFotos = (ambienteId: number) => vistoria.imagens.filter((img) => img.ambienteId === ambienteId).length;

  // Pior status entre as fotos do ambiente: mostra se ainda está sendo
  // analisado (ou falhou) em vez de um ✓ fixo que não reflete a realidade.
  const statusAmbiente = (ambienteId: number): "PROCESSANDO" | "FALHOU" | "CONCLUIDA" => {
    const imagens = vistoria.imagens.filter((img) => img.ambienteId === ambienteId);
    if (imagens.some((img) => img.statusAnalise === "PROCESSANDO" || img.statusAnalise === "PENDENTE")) return "PROCESSANDO";
    if (imagens.some((img) => img.statusAnalise === "FALHOU")) return "FALHOU";
    return "CONCLUIDA";
  };

  const done = vistoria.ambientes.filter((ambiente) => fotosVisaoGeral(ambiente.id) > 0);
  const pending = vistoria.ambientes.filter((ambiente) => fotosVisaoGeral(ambiente.id) === 0);
  const pct = vistoria.ambientes.length ? Math.round((done.length / vistoria.ambientes.length) * 100) : 0;
  const allDone = pending.length === 0;

  function openRoom(ambiente: AmbienteVistoria) {
    if (hasCameraPermission()) {
      router.push(`/imovel/${vistoriaId}/captura/${ambiente.id}`);
    } else {
      setPendingRoom(ambiente);
    }
  }

  async function gerarChecklist(permitirParcial: boolean) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await submeterVistoria(vistoriaId, permitirParcial);
      router.push(`/imovel/${vistoriaId}/gerando`);
    } catch (reason: unknown) {
      setError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível enviar a vistoria. Tente novamente.");
      setBusy(false);
    }
  }

  return (
    <main className="screen">
      <header className="screen__header">
        <button className="back-button" onClick={() => router.push("/")} aria-label="Voltar">
          ‹
        </button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 700 }}>{vistoria.endereco}</div>
          <div style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>Etapa 1 de 4 · Fotografar</div>
        </div>
        <span className="badge badge--info">{pct}%</span>
      </header>

      <div className="screen__body screen--canvas" style={{ padding: 16, gap: 10 }}>
        <div className="progress-bar">
          <div className="progress-bar__fill" style={{ width: `${pct}%` }} />
        </div>
        <p style={{ fontSize: 12.5, color: "var(--text-secondary)", marginBottom: 4 }}>
          {done.length} de {vistoria.ambientes.length} ambientes fotografados
        </p>

        {vistoria.ambientes.map((ambiente) => {
          const fotos = fotosVisaoGeral(ambiente.id);
          if (fotos > 0) {
            const status = statusAmbiente(ambiente.id);
            const icone = status === "PROCESSANDO" ? "⏳" : status === "FALHOU" ? "⚠" : "✓";
            const corFundo = status === "PROCESSANDO" ? "#FEF3C7" : status === "FALHOU" ? "#FEE2E2" : "var(--success-bg)";
            const corTexto = status === "PROCESSANDO" ? "#92400E" : status === "FALHOU" ? "#991B1B" : "var(--success-text)";
            const legenda = status === "FALHOU"
              ? "não deu certo — nova tentativa ao gerar o checklist"
              : `${totalFotos(ambiente.id)} fotos enviadas`;
            return (
              <div key={ambiente.id} className="card" style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span
                  style={{ flex: "0 0 auto", width: 30, height: 30, borderRadius: 9, background: corFundo, color: corTexto, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 800 }}
                >
                  {icone}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 700 }}>{ambiente.nome}</div>
                  {status === "PROCESSANDO" ? (
                    <div style={{ marginTop: 6 }}>
                      <div className="progress-bar progress-bar--indeterminate" style={{ height: 5 }}>
                        <div className="progress-bar__fill" />
                      </div>
                      <div style={{ marginTop: 4, fontSize: 11.5, color: "#92400E", fontWeight: 600 }}>
                        Analisando as fotos deste ambiente…
                      </div>
                    </div>
                  ) : (
                    <div style={{ marginTop: 2, fontSize: 12, color: "var(--text-secondary)" }}>
                      {legenda}
                    </div>
                  )}
                </div>
              </div>
            );
          }
          return (
            <button
              key={ambiente.id}
              type="button"
              onClick={() => openRoom(ambiente)}
              className="card"
              style={{ display: "flex", alignItems: "center", gap: 12, textAlign: "left", width: "100%" }}
            >
              <span
                style={{ flex: "0 0 auto", width: 30, height: 30, borderRadius: 9, background: "var(--canvas)", color: "var(--text-tertiary)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 800 }}
              >
                ○
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: "var(--ink)" }}>{ambiente.nome}</div>
                <div style={{ marginTop: 2, fontSize: 12, color: "var(--text-secondary)" }}>toque para fotografar</div>
              </div>
              <span style={{ color: "var(--border-dashed)" }}>›</span>
            </button>
          );
        })}

        {error ? <div className="form-alert" role="alert">{error}</div> : null}
      </div>

      <div className="screen__footer">
        {emAndamento ? (
          <div style={{ marginBottom: 10 }}>
            <div className="progress-bar progress-bar--indeterminate" style={{ height: 6 }}>
              <div className="progress-bar__fill" />
            </div>
            <p style={{ marginTop: 6, fontSize: 12.5, color: "var(--text-secondary)", textAlign: "center" }}>
              Terminando de analisar {imagensEmAndamento} {imagensEmAndamento === 1 ? "foto" : "fotos"} — pode esperar
              pra deixar o checklist mais rápido.
            </p>
          </div>
        ) : null}
        {allDone ? (
          <button className="button button--primary" disabled={busy} onClick={() => gerarChecklist(false)}>
            {busy ? "Enviando..." : "Gerar meu checklist"}
          </button>
        ) : (
          <>
            <button className="button button--primary" onClick={() => openRoom(pending[0])}>
              Fotografar {pending[0].nome}
            </button>
            {done.length > 0 ? (
              <button className="button button--secondary" disabled={busy} onClick={() => gerarChecklist(true)}>
                {busy ? "Enviando..." : "Gerar checklist com o que já tenho"}
              </button>
            ) : null}
          </>
        )}
      </div>

      {pendingRoom ? (
        <CameraPermissionSheet
          onAllow={() => {
            grantCameraPermission();
            router.push(`/imovel/${vistoriaId}/captura/${pendingRoom.id}`);
          }}
          onDismiss={() => setPendingRoom(null)}
        />
      ) : null}
    </main>
  );
}
