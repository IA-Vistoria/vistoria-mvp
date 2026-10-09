"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, CheckCircle2 } from "lucide-react";

import { AsyncState } from "@/components/ui/async-state";
import { ApiError } from "@/lib/api";
import { buscarEvidenciaUrl, buscarVistoria, revisarAchado } from "./vistoria-service";
import type { AchadoIa, AreaMarcada, DecisaoRevisao, VistoriaResponse } from "./types";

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
  | { k: "photo"; url: string; localizacao: string | null; areaMarcada: AreaMarcada | null };

interface GuidedOption {
  decisao: DecisaoRevisao;
  label: string;
  requiresContext?: boolean;
  contexto?: string;
}

const DEFAULT_OPTIONS: GuidedOption[] = [
  { decisao: "CONCORDO", label: "Registrar", requiresContext: false },
  { decisao: "CONTESTO", label: "Contestar", requiresContext: true },
  { decisao: "CONTEXTO_ADICIONAL", label: "Mais contexto", requiresContext: true },
];

function opcoesParaAchado(achado: AchadoIa): GuidedOption[] {
  const tipo = achado.tipo.toLocaleUpperCase();
  if (/UMIDADE|MOFO|INFILTRACAO/.test(tipo)) {
    return [
      { decisao: "CONCORDO", label: "Está úmida", contexto: "Está úmida ao toque." },
      { decisao: "CONTEXTO_ADICIONAL", label: "Só escurecida", contexto: "Está escurecida, mas não úmida ao toque." },
      { decisao: "CONTESTO", label: "Não é mancha", contexto: "Não é uma mancha." },
      { decisao: "CONTESTO", label: "Contestar com motivo", requiresContext: true },
      { decisao: "CONTEXTO_ADICIONAL", label: "Outra observação", requiresContext: true },
    ];
  }
  if (/FISSURA|TRINCA/.test(tipo)) {
    return [
      { decisao: "CONTEXTO_ADICIONAL", label: "Já existia", contexto: "A fissura já existia antes." },
      { decisao: "CONCORDO", label: "Aumentou", contexto: "A fissura aumentou nas últimas semanas." },
      { decisao: "CONTESTO", label: "Não é fissura", contexto: "Não é uma fissura." },
      { decisao: "CONTESTO", label: "Contestar com motivo", requiresContext: true },
      { decisao: "CONTEXTO_ADICIONAL", label: "Outra observação", requiresContext: true },
    ];
  }
  return DEFAULT_OPTIONS;
}

export function VerificacaoScreen({ vistoriaId }: VerificacaoScreenProps) {
  const router = useRouter();
  const chatRef = useRef<HTMLDivElement>(null);

  const [vistoria, setVistoria] = useState<VistoriaResponse | null>(null);
  const [pendentes, setPendentes] = useState<PendingFinding[]>([]);
  const [index, setIndex] = useState(0);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  // Tela de transição entre ambientes: mostrada quando o próximo apontamento
  // pendente pertence a um ambiente diferente do atual, pra dar a sensação de
  // "terminei esse cômodo" antes de seguir pro próximo, em vez de tudo correr
  // junto no mesmo chat contínuo.
  const [transicaoAmbiente, setTransicaoAmbiente] = useState<{ concluido: string; proximo: string } | null>(null);
  const [awaitingContext, setAwaitingContext] = useState<GuidedOption | null>(null);
  const [contexto, setContexto] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [photoStatus, setPhotoStatus] = useState<"loading" | "ready" | "error">("loading");

  async function loadPhoto(finding: PendingFinding) {
    setPhotoStatus("loading");
    try {
      const url = await buscarEvidenciaUrl(vistoriaId, finding.imagemId);
      setMessages((current) => [
        ...current,
        { k: "photo", url, localizacao: finding.achado.localizacao, areaMarcada: finding.achado.areaMarcada },
      ]);
      setPhotoStatus("ready");
    } catch {
      setPhotoStatus("error");
    }
  }

  async function loadFinding(finding: PendingFinding) {
    setAwaitingContext(null);
    setContexto("");
    // Mensagem curta e conversacional (gerada pela IA) que guia a pessoa na
    // vistoria. Os campos técnicos completos (evidência, impacto, recomendação)
    // só aparecem no relatório em PDF — aqui viram parede de texto.
    const texto = finding.achado.mensagemGuiada ?? finding.achado.descricao;
    setMessages((current) => [...current, { k: "ai", text: texto }]);
    await loadPhoto(finding);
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
  const opcoes = atual ? opcoesParaAchado(atual.achado) : DEFAULT_OPTIONS;

  async function enviarDecisao(decisao: DecisaoRevisao, label: string, texto?: string) {
    if (!atual || busy || photoStatus !== "ready") return;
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
        if (proximo >= pendentes.length) {
          router.push(`/imovel/${vistoriaId}/checklist`);
        } else {
          const proximoAmbiente = pendentes[proximo].ambienteNome;
          if (proximoAmbiente !== atual.ambienteNome) {
            setTransicaoAmbiente({ concluido: atual.ambienteNome, proximo: proximoAmbiente });
          } else {
            loadFinding(pendentes[proximo]);
          }
        }
        setBusy(false);
      }, 500);
    } catch (reason: unknown) {
      setMessages((current) => current.filter((m) => m.k !== "typing"));
      setError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível registrar sua resposta.");
      setBusy(false);
    }
  }

  function avancarParaProximoAmbiente() {
    setTransicaoAmbiente(null);
    const proximo = pendentes[index];
    if (proximo) loadFinding(proximo);
  }

  return (
    <main className="screen verification-screen">
      <header className="screen__header verification-screen__header">
        <button className="back-button" onClick={() => router.push(`/imovel/${vistoriaId}/checklist`)} aria-label="Voltar">
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <div className="verification-screen__title">
          <h1>
            Verificação guiada{atual ? ` · ${atual.ambienteNome}` : ""}
          </h1>
          <span>
            {concluido ? "Concluída" : `Item ${index + 1} de ${pendentes.length}`}
          </span>
        </div>
        {!concluido ? <span className="badge badge--info verification-screen__progress">{index + 1}/{pendentes.length}</span> : null}
      </header>

      {transicaoAmbiente ? (
        <div
          className="screen__body screen--canvas"
          style={{ padding: 24, alignItems: "center", justifyContent: "center", textAlign: "center", gap: 14, background: "var(--success-bg)" }}
        >
          <div
            style={{ width: 64, height: 64, borderRadius: "50%", background: "var(--success-text)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 30, fontWeight: 800 }}
          >
            <CheckCircle2 size={32} strokeWidth={2.2} aria-hidden="true" />
          </div>
          <p style={{ fontSize: 18, fontWeight: 800, color: "var(--success-text)" }}>
            Verificação da {transicaoAmbiente.concluido} concluída!
          </p>
          <p style={{ fontSize: 13.5, color: "var(--success-text)" }}>
            Vamos continuar para o próximo ambiente.
          </p>
        </div>
      ) : concluido ? (
        <div className="screen__body screen--canvas" style={{ padding: 16, alignItems: "center", justifyContent: "center", textAlign: "center", gap: 10 }}>
          <p style={{ fontSize: 16, fontWeight: 800 }}>Verificação concluída</p>
          <p style={{ fontSize: 13.5, color: "var(--text-secondary)" }}>
            {pendentes.length === 0 ? "Não havia apontamentos para conferir." : "Todos os apontamentos foram respondidos."}
          </p>
        </div>
      ) : (
        <div ref={chatRef} className="chat verification-chat">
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
              const area = message.areaMarcada;
              return (
                <div key={idx} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                  <div style={{ position: "relative", display: "inline-block", maxWidth: "100%" }}>
                    {/* Sem recorte (nem object-fit: cover): a marcação é calculada
                        sobre a foto inteira, então o retângulo exibido tem que
                        corresponder exatamente à área visível, sem cortar nada. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={message.url}
                      alt="Foto do achado em verificação"
                      style={{ borderRadius: 13, display: "block", width: "auto", height: "auto", maxWidth: "100%", maxHeight: 340 }}
                    />
                    {area ? (
                      <div
                        style={{
                          position: "absolute",
                          left: `${area.x * 100}%`,
                          top: `${area.y * 100}%`,
                          width: `${area.largura * 100}%`,
                          height: `${area.altura * 100}%`,
                          border: "2px dashed #FACC15",
                          borderRadius: 4,
                          background: "rgba(250, 204, 21, 0.12)",
                          boxSizing: "border-box",
                          pointerEvents: "none",
                        }}
                      >
                        <span
                          style={{
                            position: "absolute",
                            top: -22,
                            left: -2,
                            fontSize: 10.5,
                            fontWeight: 700,
                            color: "#92400E",
                            background: "#FEF9C3",
                            padding: "2px 6px",
                            borderRadius: 999,
                            whiteSpace: "nowrap",
                          }}
                        >
                          área aproximada
                        </span>
                      </div>
                    ) : null}
                  </div>
                  {message.localizacao ? (
                    <p style={{ fontSize: 12, color: "var(--text-secondary)" }}>Localização: {message.localizacao}</p>
                  ) : null}
                </div>
              );
            }
            return (
              <div key={idx} className={`chat-bubble chat-bubble--${message.k === "ai" ? "ai" : "me"}`}>
                {message.text}
              </div>
            );
          })}

          {photoStatus === "loading" ? <p role="status">Carregando foto do apontamento…</p> : null}
          {photoStatus === "error" ? (
            <div className="form-alert" role="alert">
              <p>Não foi possível carregar a foto deste apontamento. Confira a imagem antes de decidir.</p>
              <button type="button" className="button button--secondary" onClick={() => atual && loadPhoto(atual)}>
                Tentar novamente
              </button>
            </div>
          ) : null}

          {!busy && !awaitingContext ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 2 }}>
              {opcoes.map((option) => (
                <button
                  key={option.label}
                  type="button"
                  className="chip"
                  disabled={photoStatus !== "ready"}
                  onClick={() => (option.requiresContext ? setAwaitingContext(option) : enviarDecisao(option.decisao, option.label, option.contexto))}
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
                disabled={!contexto.trim() || busy || photoStatus !== "ready"}
                onClick={() => {
                  enviarDecisao(awaitingContext.decisao, awaitingContext.label, contexto.trim());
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
        {transicaoAmbiente ? (
          <button className="button button--primary" onClick={avancarParaProximoAmbiente}>
            Iniciar verificação: {transicaoAmbiente.proximo}
          </button>
        ) : concluido ? (
          <button className="button button--primary" onClick={() => router.push(`/imovel/${vistoriaId}/checklist`)}>
            Voltar ao checklist
          </button>
        ) : null}
      </div>
    </main>
  );
}
