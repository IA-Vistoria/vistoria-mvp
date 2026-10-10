"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, CheckCircle2 } from "lucide-react";

import { AsyncState } from "@/components/ui/async-state";
import { ApiError } from "@/lib/api";
import { getSession, primeiroNome } from "@/lib/auth";
import { buscarEvidenciaUrl, buscarVistoria, revisarAchado } from "./vistoria-service";
import type { AchadoIa, AreaMarcada, VistoriaResponse } from "./types";
import { DEFAULT_OPTIONS, opcoesParaAchado, type GuidedOption } from "./verification-options";

interface VerificacaoScreenProps {
  vistoriaId: number;
}

interface PendingFinding {
  ordemAmbiente: number;
  imagemId: number;
  ambienteNome: string;
  achado: AchadoIa;
}

type ChatMessage =
  | { k: "ai"; text: string }
  | { k: "me"; text: string }
  | { k: "typing" }
  | { k: "photo"; url: string; localizacao: string | null; areaMarcada: AreaMarcada | null };

const PESO_GRAVIDADE: Record<string, number> = { CRITICA: 0, ALTA: 1, MEDIA: 2, BAIXA: 3 };
const ROTULO_GRAVIDADE: Record<string, string> = { CRITICA: "crítica", ALTA: "alta", MEDIA: "média", BAIXA: "baixa" };

function pesoGravidade(achado: AchadoIa): number {
  return PESO_GRAVIDADE[achado.gravidadeNormalizada ?? ""] ?? 4;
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
  const [relatorioFinalizado, setRelatorioFinalizado] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [photoStatus, setPhotoStatus] = useState<"loading" | "ready" | "error">("loading");
  // Vários apontamentos podem vir da mesma foto: cada uma é baixada uma vez e liberada ao sair da tela.
  const fotosRef = useRef(new Map<number, string>());
  const montadaRef = useRef(true);

  useEffect(() => {
    const fotos = fotosRef.current;
    montadaRef.current = true;
    return () => {
      montadaRef.current = false;
      fotos.forEach((url) => URL.revokeObjectURL?.(url));
      fotos.clear();
    };
  }, []);

  async function loadPhoto(finding: PendingFinding) {
    setPhotoStatus("loading");
    try {
      let url = fotosRef.current.get(finding.imagemId);
      if (!url) {
        url = await buscarEvidenciaUrl(vistoriaId, finding.imagemId);
        if (!montadaRef.current) {
          URL.revokeObjectURL?.(url);
          return;
        }
        fotosRef.current.set(finding.imagemId, url);
      }
      const fotoUrl = url;
      setMessages((current) => [
        ...current,
        { k: "photo", url: fotoUrl, localizacao: finding.achado.localizacao, areaMarcada: finding.achado.areaMarcada },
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
    const texto = finding.achado.perguntaVerificacao ?? finding.achado.mensagemGuiada ?? finding.achado.descricao;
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
        const ordemDoAmbiente = new Map(result.ambientes.map((ambiente) => [ambiente.id, ambiente.ordem]));
        const flat: PendingFinding[] = (result.analiseIa?.imagens ?? []).flatMap((img) =>
          img.achados
            .filter((achado) => !respondidos.has(`${img.imagemId}:${achado.indice}`))
            .map((achado) => ({
              ordemAmbiente: (img.ambiente && ordemDoAmbiente.get(img.ambiente.id)) ?? Number.MAX_SAFE_INTEGER,
              imagemId: img.imagemId,
              ambienteNome: img.ambiente ? ambientesPorId.get(img.ambiente.id) ?? img.ambiente.nome : "Ambiente",
              achado,
            })),
        );
        // Por ambiente, na ordem do roteiro; dentro dele, do achado mais grave para o mais leve.
        flat.sort((a, b) => a.ordemAmbiente - b.ordemAmbiente || pesoGravidade(a.achado) - pesoGravidade(b.achado));
        setVistoria(result);
        setPendentes(flat);
        if (flat.length > 0) {
          const nome = primeiroNome(getSession());
          const abertura = "Vou mostrar, um de cada vez, o que notei nas fotos. Você confirma ou corrige cada item.";
          setMessages([{ k: "ai", text: nome ? `Oi, ${nome}! ${abertura}` : abertura }]);
          loadFinding(flat[0]);
        }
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

  function rolarConversaAteOFim() {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight;
  }

  useEffect(rolarConversaAteOFim, [messages]);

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

  const nome = primeiroNome(getSession());
  const atual = pendentes[index];
  const concluido = pendentes.length === 0 || index >= pendentes.length;
  const opcoes = atual ? opcoesParaAchado(atual.achado) : DEFAULT_OPTIONS;

  // O contexto pré-definido vai para a API, mas a bolha mostra só o que a pessoa escolheu ou escreveu.
  async function enviarDecisao(opcao: GuidedOption, textoDigitado?: string) {
    if (!atual || busy || photoStatus !== "ready") return;
    setBusy(true);
    setError("");
    const bolha = textoDigitado ? `${opcao.label}: ${textoDigitado}` : opcao.label;
    setMessages((current) => [...current, { k: "me", text: bolha }, { k: "typing" }]);
    try {
      await revisarAchado(vistoriaId, {
        imagemId: atual.imagemId,
        indiceAchado: atual.achado.indice,
        decisao: opcao.decisao,
        contexto: textoDigitado ?? opcao.contexto,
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
      if (reason instanceof ApiError && reason.problem.type === "urn:vistoria:problem:report-finalized") {
        setRelatorioFinalizado(true);
      }
      setError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível registrar sua resposta.");
      setBusy(false);
    }
  }

  // A manifestação é gravada com upsert: voltar ao item anterior e responder de novo substitui a resposta.
  function desfazerUltimaResposta() {
    const anterior = index - 1;
    if (anterior < 0 || busy) return;
    setTransicaoAmbiente(null);
    setError("");
    setIndex(anterior);
    setMessages((current) => [...current, { k: "ai", text: "Tudo bem, vamos rever o item anterior. Escolha a resposta de novo." }]);
    loadFinding(pendentes[anterior]);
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
            {nome ? `Boa, ${nome}! ` : ""}Vamos continuar para o próximo ambiente.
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
        <div ref={chatRef} className="chat verification-chat" aria-live="polite">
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
                <FotoApontamento
                  key={idx}
                  url={message.url}
                  areaMarcada={message.areaMarcada}
                  localizacao={message.localizacao}
                  onCarregada={rolarConversaAteOFim}
                />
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

          {atual && photoStatus === "ready" ? (
            <div className="verification-finding" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {atual.achado.gravidadeNormalizada ? (
                <span className="badge badge--info" style={{ alignSelf: "flex-start" }}>
                  Gravidade {ROTULO_GRAVIDADE[atual.achado.gravidadeNormalizada] ?? atual.achado.gravidadeNormalizada.toLowerCase()}
                </span>
              ) : null}
              {atual.achado.impacto || atual.achado.recomendacao ? (
                <details>
                  <summary>Por que isso importa</summary>
                  {atual.achado.impacto ? <p>{atual.achado.impacto}</p> : null}
                  {atual.achado.recomendacao ? <p>Recomendação: {atual.achado.recomendacao}</p> : null}
                </details>
              ) : null}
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
                  onClick={() => (option.requiresContext ? setAwaitingContext(option) : enviarDecisao(option))}
                >
                  {option.label}
                </button>
              ))}
              {index > 0 ? (
                <button type="button" className="chip" onClick={desfazerUltimaResposta}>
                  Desfazer última resposta
                </button>
              ) : null}
            </div>
          ) : null}

          {awaitingContext ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <label htmlFor="verificacao-contexto" style={{ fontSize: 13, fontWeight: 700 }}>Sua observação</label>
              <textarea
                id="verificacao-contexto"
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
                  enviarDecisao(awaitingContext, contexto.trim());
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
        {relatorioFinalizado ? (
          <button className="button button--primary" onClick={() => router.push(`/imovel/${vistoriaId}/relatorio`)}>
            Ver relatório
          </button>
        ) : transicaoAmbiente ? (
          <>
            <button className="button button--primary" onClick={avancarParaProximoAmbiente}>
              Iniciar verificação: {transicaoAmbiente.proximo}
            </button>
            <button className="button button--secondary" onClick={desfazerUltimaResposta}>
              Desfazer última resposta
            </button>
          </>
        ) : concluido ? (
          <button className="button button--primary" onClick={() => router.push(`/imovel/${vistoriaId}/checklist`)}>
            Voltar ao checklist
          </button>
        ) : null}
      </div>
    </main>
  );
}

interface FotoApontamentoProps {
  url: string;
  areaMarcada: AreaMarcada | null;
  localizacao: string | null;
  onCarregada: () => void;
}

// Até a foto carregar, a área reservada evita que ela empurre as opções para fora da tela.
function FotoApontamento({ url, areaMarcada: area, localizacao, onCarregada }: FotoApontamentoProps) {
  const [carregada, setCarregada] = useState(false);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
      <div style={{ position: "relative", display: "inline-block", maxWidth: "100%", minHeight: carregada ? undefined : 200 }}>
        {/* Sem recorte (nem object-fit: cover): a marcação é calculada
            sobre a foto inteira, então o retângulo exibido tem que
            corresponder exatamente à área visível, sem cortar nada. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt="Foto do achado em verificação"
          onLoad={() => {
            setCarregada(true);
            onCarregada();
          }}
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
      {localizacao ? (
        <p style={{ fontSize: 12, color: "var(--text-secondary)" }}>Localização: {localizacao}</p>
      ) : null}
    </div>
  );
}
