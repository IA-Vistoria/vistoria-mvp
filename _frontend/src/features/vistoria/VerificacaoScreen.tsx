"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { AsyncState } from "@/components/ui/async-state";
import { ApiError } from "@/lib/api";
import { buscarEvidenciaUrl, buscarVistoria, concluirRelatorio, revisarAchado } from "./vistoria-service";
import type { AchadoIa, DecisaoRevisao, VistoriaResponse } from "./types";

interface VerificacaoScreenProps {
  vistoriaId: number;
}

interface PendingFinding {
  imagemId: number;
  ambienteNome: string;
  achado: AchadoIa;
}

type ChatMessage =
  | { k: "ai"; text: string }
  | { k: "me"; text: string }
  | { k: "typing" }
  | { k: "photo"; url: string; localizacao: string | null };

const OPTIONS: { decisao: DecisaoRevisao; label: string; requiresContext: boolean }[] = [
  { decisao: "CONCORDO", label: "Registrar", requiresContext: false },
  { decisao: "CONTEXTO_ADICIONAL", label: "Mais contexto", requiresContext: true },
];

const LIMITE_PREVIA = 110;

function previaTexto(texto: string, limite: number): string {
  if (texto.length <= limite) return texto;
  const cortado = texto.slice(0, limite);
  const ultimoEspaco = cortado.lastIndexOf(" ");
  return (ultimoEspaco > 40 ? cortado.slice(0, ultimoEspaco) : cortado).trimEnd() + "…";
}

export function VerificacaoScreen({ vistoriaId }: VerificacaoScreenProps) {
  const router = useRouter();
  const chatRef = useRef<HTMLDivElement>(null);

  const [vistoria, setVistoria] = useState<VistoriaResponse | null>(null);
  const [pendentes, setPendentes] = useState<PendingFinding[]>([]);
  const [index, setIndex] = useState(0);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [awaitingContext, setAwaitingContext] = useState<DecisaoRevisao | null>(null);
  const [expandidas, setExpandidas] = useState<Set<number>>(new Set());
  const [contexto, setContexto] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");

  async function loadFinding(finding: PendingFinding) {
    setMessages((current) => [
      ...current,
      { k: "ai", text: `Vamos conferir ${finding.ambienteNome}: ${finding.achado.descricao}` },
    ]);
    setAwaitingContext(null);
    setContexto("");
    try {
      const url = await buscarEvidenciaUrl(vistoriaId, finding.imagemId);
      setMessages((current) => [...current, { k: "photo", url, localizacao: finding.achado.localizacao }]);
    } catch {
      // Sem a foto disponível, a conversa segue só com o texto do achado.
    }

    let atraso = 450;
    if (finding.achado.evidencia) {
      const evidencia = finding.achado.evidencia;
      setTimeout(
        () => setMessages((current) => [...current, { k: "ai", text: `O que me chamou atenção: ${evidencia}` }]),
        atraso,
      );
      atraso += 450;
    }
    if (finding.achado.impacto && finding.achado.gravidadeNormalizada !== "BAIXA") {
      const impacto = finding.achado.impacto;
      setTimeout(
        () => setMessages((current) => [...current, { k: "ai", text: `Por que isso importa: ${impacto}` }]),
        atraso,
      );
      atraso += 450;
    }
    if (finding.achado.recomendacao) {
      const recomendacao = finding.achado.recomendacao;
      setTimeout(() => setMessages((current) => [...current, { k: "ai", text: recomendacao }]), atraso);
    }
  }

  useEffect(() => {
    let active = true;
    buscarVistoria(vistoriaId)
      .then((result) => {
        if (!active) return;
        if (result.status === "AGUARDANDO_IA") {
          router.replace(`/imovel/${vistoriaId}/gerando`);
          return;
        }
        const ambientesPorId = new Map(result.ambientes.map((ambiente) => [ambiente.id, ambiente.nome]));
        const respondidos = new Set(result.manifestacoes.map((item) => `${item.imagemId}:${item.indiceAchado}`));
        const flat: PendingFinding[] = (result.analiseIa?.imagens ?? []).flatMap((img) =>
          img.achados
            .filter((achado) => !respondidos.has(`${img.imagemId}:${achado.indice}`))
            .map((achado) => ({
              imagemId: img.imagemId,
              ambienteNome: img.ambiente ? ambientesPorId.get(img.ambiente.id) ?? img.ambiente.nome : "Ambiente",
              achado,
            })),
        );
        setVistoria(result);
        setPendentes(flat);
        if (flat.length > 0) loadFinding(flat[0]);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setLoadError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível carregar a verificação.");
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vistoriaId, router]);

  useEffect(() => {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight;
  }, [messages]);

  if (loadError) {
    return (
      <main className="screen">
        <AsyncState role="alert" title="Não foi possível continuar" description={loadError} />
      </main>
    );
  }

  if (!vistoria) {
    return (
      <main className="screen">
        <AsyncState title="Carregando" description="Preparando a verificação guiada…" />
      </main>
    );
  }

  const atual = pendentes[index];
  const concluido = pendentes.length === 0 || index >= pendentes.length;

  async function enviarDecisao(decisao: DecisaoRevisao, label: string, texto?: string) {
    if (!atual || busy) return;
    setBusy(true);
    setError("");
    setMessages((current) => [...current, { k: "me", text: texto ? `${label}: ${texto}` : label }, { k: "typing" }]);
    try {
      await revisarAchado(vistoriaId, {
        imagemId: atual.imagemId,
        indiceAchado: atual.achado.indice,
        decisao,
        contexto: texto,
      });
      setTimeout(() => {
        setMessages((current) => current.filter((m) => m.k !== "typing"));
        const proximo = index + 1;
        setIndex(proximo);
        if (proximo < pendentes.length) loadFinding(pendentes[proximo]);
        setBusy(false);
      }, 500);
    } catch (reason: unknown) {
      setMessages((current) => current.filter((m) => m.k !== "typing"));
      setError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível registrar sua resposta.");
      setBusy(false);
    }
  }

  async function finalizar() {
    setBusy(true);
    try {
      await concluirRelatorio(vistoriaId);
    } catch {
      // A vistoria já fica disponível assim que a IA termina a análise;
      // esta chamada só formaliza o estado quando o backend evoluir isso.
    }
    router.push(`/imovel/${vistoriaId}/relatorio`);
  }

  return (
    <main className="screen">
      <header className="screen__header">
        <button className="back-button" onClick={() => router.push(`/imovel/${vistoriaId}/checklist`)} aria-label="Voltar">
          ‹
        </button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 700 }}>
            Verificação guiada{atual ? ` · ${atual.ambienteNome}` : ""}
          </div>
          <div style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>
            {concluido ? "Concluída" : `Item ${index + 1} de ${pendentes.length}`}
          </div>
        </div>
      </header>

      {concluido ? (
        <div className="screen__body screen--canvas" style={{ padding: 16, alignItems: "center", justifyContent: "center", textAlign: "center", gap: 10 }}>
          <p style={{ fontSize: 16, fontWeight: 800 }}>Verificação concluída</p>
          <p style={{ fontSize: 13.5, color: "var(--text-secondary)" }}>
            {pendentes.length === 0 ? "Não havia apontamentos para conferir." : "Todos os apontamentos foram respondidos."}
          </p>
        </div>
      ) : (
        <div ref={chatRef} className="chat">
          {messages.map((message, idx) => {
            if (message.k === "typing") {
              return (
                <div key={idx} className="chat-typing">
                  <span />
                  <span />
                  <span />
                </div>
              );
            }
            if (message.k === "photo") {
              return (
                <div key={idx} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={message.url} alt="" style={{ borderRadius: 13, height: 160, width: "100%", objectFit: "cover" }} />
                  {message.localizacao ? (
                    <p style={{ fontSize: 12, color: "var(--text-secondary)" }}>Localização: {message.localizacao}</p>
                  ) : null}
                </div>
              );
            }
            if (message.k === "ai") {
              const longa = message.text.length > LIMITE_PREVIA;
              const expandida = expandidas.has(idx);
              return (
                <div key={idx} className="chat-bubble chat-bubble--ai">
                  {longa && !expandida ? previaTexto(message.text, LIMITE_PREVIA) : message.text}
                  {longa ? (
                    <button
                      type="button"
                      onClick={() => setExpandidas((current) => {
                        const next = new Set(current);
                        if (expandida) next.delete(idx);
                        else next.add(idx);
                        return next;
                      })}
                      style={{
                        display: "block",
                        marginTop: 4,
                        padding: 0,
                        border: "none",
                        background: "none",
                        color: "var(--primary)",
                        fontWeight: 700,
                        fontSize: 12.5,
                        cursor: "pointer",
                      }}
                    >
                      {expandida ? "Ver menos" : "Ver mais"}
                    </button>
                  ) : null}
                </div>
              );
            }
            return (
              <div key={idx} className="chat-bubble chat-bubble--me">
                {message.text}
              </div>
            );
          })}

          {!busy && !awaitingContext ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 2 }}>
              {OPTIONS.map((option) => (
                <button
                  key={option.decisao}
                  type="button"
                  className="chip"
                  onClick={() => (option.requiresContext ? setAwaitingContext(option.decisao) : enviarDecisao(option.decisao, option.label))}
                >
                  {option.label}
                </button>
              ))}
            </div>
          ) : null}

          {awaitingContext ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <textarea
                value={contexto}
                onChange={(event) => setContexto(event.target.value)}
                maxLength={1000}
                rows={3}
                placeholder="O que você quer acrescentar? (ex: o que um profissional disse no local, se você acha que não é isso, histórico do imóvel...)"
                style={{ width: "100%", padding: "13px 14px", border: "1px solid var(--border)", borderRadius: "var(--radius-md)", fontSize: 14, fontFamily: "inherit" }}
              />
              <button
                className="button button--primary"
                disabled={!contexto.trim() || busy}
                onClick={() => {
                  const label = OPTIONS.find((o) => o.decisao === awaitingContext)?.label ?? "";
                  enviarDecisao(awaitingContext, label, contexto.trim());
                }}
              >
                Enviar
              </button>
            </div>
          ) : null}
        </div>
      )}

      <div className="screen__footer">
        {error ? <div className="form-alert" role="alert">{error}</div> : null}
        {concluido ? (
          <button className="button button--primary" disabled={busy} onClick={finalizar}>
            {busy ? "Concluindo..." : "Concluir vistoria"}
          </button>
        ) : null}
      </div>
    </main>
  );
}
