"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";

import { AsyncState } from "@/components/ui/async-state";
import { ApiError } from "@/lib/api";
import { getSession, primeiroNome } from "@/lib/auth";
import { buscarEvidenciaUrl, buscarVistoria, revisarLote } from "./vistoria-service";
import type { AchadoIa, Apontamento, AreaMarcada, VistoriaResponse } from "./types";
import { DEFAULT_OPTIONS, opcoesParaAchado, type GuidedOption } from "./verification-options";
import { listarApontamentos } from "./apontamentos";
import { useAutoScroll } from "./use-auto-scroll";
import { aberturaVerificacao } from "./conversa-textos";

interface VerificacaoScreenProps {
  vistoriaId: number;
}

interface PendingApontamento {
  ordemGlobal: number;
  totalGlobal: number;
  apontamento: Apontamento;
  ordemAmbiente: number;
  imagemId: number;
  ambienteNome: string;
  achado: AchadoIa | null;
  totalFotos: number;
}

type ChatMessage =
  | { k: "ai"; text: string }
  | { k: "me"; text: string }
  | { k: "typing" }
  | { k: "divider"; text: string }
  | { k: "photo"; url: string; localizacao: string | null; areaMarcada: AreaMarcada | null };

const ROTULO_GRAVIDADE: Record<string, string> = { CRITICA: "crítica", ALTA: "alta", MEDIA: "média", BAIXA: "baixa" };

export function VerificacaoScreen({ vistoriaId }: VerificacaoScreenProps) {
  const router = useRouter();
  const { containerRef, onScroll, onContentChange, scrollToLatest, hasNewMessages } = useAutoScroll();

  const [vistoria, setVistoria] = useState<VistoriaResponse | null>(null);
  const [pendentes, setPendentes] = useState<PendingApontamento[]>([]);
  const [totalApontamentos, setTotalApontamentos] = useState(0);
  const [index, setIndex] = useState(0);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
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

  async function loadPhoto(finding: PendingApontamento) {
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
        {
          k: "photo",
          url: fotoUrl,
          localizacao: finding.achado?.localizacao ?? null,
          areaMarcada: finding.achado?.areaMarcada ?? null,
        },
      ]);
      setPhotoStatus("ready");
    } catch {
      setPhotoStatus("error");
    }
  }

  async function loadFinding(finding: PendingApontamento) {
    setAwaitingContext(null);
    setContexto("");
    // Mensagem curta e conversacional (gerada pela IA) que guia a pessoa na
    // vistoria. Usa dados do representante ou o título do apontamento.
    const texto =
      finding.achado?.perguntaVerificacao ??
      finding.achado?.mensagemGuiada ??
      finding.achado?.descricao ??
      finding.apontamento.titulo;
    setMessages((current) => [...current,
      { k: "divider", text: `Item ${finding.ordemGlobal + 1} de ${finding.totalGlobal} · ${finding.ambienteNome}` },
      { k: "ai", text: texto }]);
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
        const ordemDoAmbiente = new Map(result.ambientes.map((ambiente) => [ambiente.id, ambiente.ordem]));

        const todosApontamentos = listarApontamentos(result);
        setTotalApontamentos(todosApontamentos.length);
        const respondidos = todosApontamentos.filter((ap) => ap.respondido).length;
        const flat: PendingApontamento[] = todosApontamentos
          .map((ap, ordemGlobal) => ({ ap, ordemGlobal }))
          .filter(({ ap }) => !ap.respondido)
          .map(({ ap, ordemGlobal }) => {
            const imgRep = result.analiseIa?.imagens?.find((i) => i.imagemId === ap.representante.imagemId);
            const achadoRep = imgRep?.achados?.find((a) => a.indice === ap.representante.indiceAchado) ?? null;
            const ambId = ap.ambienteId;
            const ordem = ambId != null ? (ordemDoAmbiente.get(ambId) ?? Number.MAX_SAFE_INTEGER) : Number.MAX_SAFE_INTEGER;
            const ambNome = ambId != null ? (ambientesPorId.get(ambId) ?? ap.ambienteNome) : ap.ambienteNome;

            return {
              ordemGlobal,
              totalGlobal: todosApontamentos.length,
              apontamento: ap,
              ordemAmbiente: ordem,
              imagemId: ap.representante.imagemId,
              ambienteNome: ambNome,
              achado: achadoRep,
              totalFotos: ap.fotos ? ap.fotos.length : 1,
            };
          });

        setVistoria(result);
        setPendentes(flat);
        if (flat.length > 0) {
          const nome = primeiroNome(getSession());
          const abertura = aberturaVerificacao(respondidos, todosApontamentos.length);
          setMessages([{ k: "ai", text: nome && respondidos === 0 ? `Oi, ${nome}! ${abertura}` : abertura }]);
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
    onContentChange();
  }

  // O pin é guardado em ref; somente o histórico aciona o efeito.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(rolarConversaAteOFim, [messages]);

  // Só a fala mais recente da IA é região viva. A chave fixa mantém o mesmo nó
  // no DOM quando surge uma fala nova, então o leitor anuncia a troca de texto
  // sem reler o histórico.
  const indiceUltimaFalaIa = messages.map((message) => message.k).lastIndexOf("ai");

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
  const opcoes = atual?.achado ? opcoesParaAchado(atual.achado) : DEFAULT_OPTIONS;

  // O contexto pré-definido vai para a API, mas a bolha mostra só o que a pessoa escolheu ou escreveu.
  async function enviarDecisao(opcao: GuidedOption, textoDigitado?: string) {
    if (!atual || busy || photoStatus !== "ready") return;
    setBusy(true);
    setError("");
    const bolha = textoDigitado ? `${opcao.label}: ${textoDigitado}` : opcao.label;
    setMessages((current) => [...current, { k: "me", text: bolha }, { k: "typing" }]);
    try {
      await revisarLote(vistoriaId, {
        membros: atual.apontamento.membros,
        decisao: opcao.decisao,
        contexto: textoDigitado ?? opcao.contexto,
      });
      setMessages((current) => current.filter((m) => m.k !== "typing"));
      const proximo = index + 1;
      setIndex(proximo);
      if (proximo >= pendentes.length) {
        router.push(`/imovel/${vistoriaId}/checklist`);
      } else {
        const proximoAmbiente = pendentes[proximo].ambienteNome;
        if (proximoAmbiente !== atual.ambienteNome) {
          setMessages((current) => [...current,
            { k: "divider", text: `${atual.ambienteNome} verificado` },
            { k: "ai", text: `Agora vamos para ${proximoAmbiente}.` }]);
        }
        loadFinding(pendentes[proximo]);
      }
      setBusy(false);
    } catch (reason: unknown) {
      setMessages((current) => current.filter((m) => m.k !== "typing"));
      if (reason instanceof ApiError && reason.problem.type === "urn:vistoria:problem:report-finalized") {
        setRelatorioFinalizado(true);
      }
      setError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível registrar sua resposta.");
      setBusy(false);
    }
  }

  // A manifestação é gravada com upsert em lote: voltar ao item anterior e responder de novo substitui a resposta de todos os membros.
  function desfazerUltimaResposta() {
    const anterior = index - 1;
    if (anterior < 0 || busy) return;
    setError("");
    setIndex(anterior);
    setMessages((current) => [...current, { k: "ai", text: "Tudo bem, vamos rever o item anterior. Escolha a resposta de novo." }]);
    loadFinding(pendentes[anterior]);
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
            {concluido ? "Concluída" : `Item ${atual.ordemGlobal + 1} de ${totalApontamentos}`}
          </span>
        </div>
        {!concluido ? <span className="badge badge--info verification-screen__progress">{atual.ordemGlobal + 1}/{totalApontamentos}</span> : null}
      </header>

      {concluido ? (
        <div className="screen__body screen--canvas" style={{ padding: 16, alignItems: "center", justifyContent: "center", textAlign: "center", gap: 10 }}>
          <p style={{ fontSize: 16, fontWeight: 800 }}>Verificação concluída</p>
          <p style={{ fontSize: 13.5, color: "var(--text-secondary)" }}>
            {totalApontamentos === 0 ? "Não havia apontamentos para conferir." : "Todos os apontamentos foram respondidos."}
          </p>
        </div>
      ) : (
        <div className="chat-region">
        <div ref={containerRef} onScroll={onScroll} className="chat verification-chat">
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
            if (message.k === "divider") {
              return <div key={idx} className="verification-chat__divider">{message.text}</div>;
            }
            const falaViva = idx === indiceUltimaFalaIa;
            return (
              <div
                key={falaViva ? "fala-viva" : idx}
                className={`chat-bubble chat-bubble--${message.k === "ai" ? "ai" : "me"}`}
                aria-live={falaViva ? "polite" : undefined}
              >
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
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                {atual.apontamento.gravidade ? (
                  <span className="badge badge--info" style={{ alignSelf: "flex-start" }}>
                    Gravidade {ROTULO_GRAVIDADE[atual.apontamento.gravidade] ?? atual.apontamento.gravidade.toLowerCase()}
                  </span>
                ) : null}
                {atual.totalFotos > 1 ? (
                  <span className="badge badge--neutral">
                    Visto em {atual.totalFotos} fotos
                  </span>
                ) : null}
              </div>
              {atual.achado?.impacto || atual.achado?.recomendacao ? (
                <details>
                  <summary>Por que isso importa</summary>
                  {atual.achado?.impacto ? <p>{atual.achado.impacto}</p> : null}
                  {atual.achado?.recomendacao ? <p>Recomendação: {atual.achado.recomendacao}</p> : null}
                </details>
              ) : null}
            </div>
          ) : null}

        </div>
        {hasNewMessages ? (
          <button type="button" className="chat-region__new" onClick={scrollToLatest}>Novas mensagens ↓</button>
        ) : null}
        </div>
      )}

      <div className="screen__footer verification-screen__footer">
        {error ? <div className="form-alert" role="alert">{error}</div> : null}
        {!concluido && !relatorioFinalizado && !busy && !awaitingContext ? (
          <div className="verification-screen__choices">
            {opcoes.map((option) => (
              <button key={option.label} type="button" className="chip" disabled={photoStatus !== "ready"}
                onClick={() => (option.requiresContext ? setAwaitingContext(option) : enviarDecisao(option))}>
                {option.label}
              </button>
            ))}
            {index > 0 ? <button type="button" className="chip" onClick={desfazerUltimaResposta}>Desfazer última resposta</button> : null}
          </div>
        ) : null}
        {awaitingContext ? (
          <div className="verification-screen__context">
            <label htmlFor="verificacao-contexto">Sua observação</label>
            <textarea id="verificacao-contexto" value={contexto} onChange={(event) => setContexto(event.target.value)}
              maxLength={1000} rows={3} placeholder="O que você quer acrescentar?" />
            <button className="button button--primary" disabled={!contexto.trim() || busy || photoStatus !== "ready"}
              onClick={() => { void enviarDecisao(awaitingContext, contexto.trim()); }}>Enviar</button>
          </div>
        ) : null}
        {relatorioFinalizado ? (
          <button className="button button--primary" onClick={() => router.push(`/imovel/${vistoriaId}/relatorio`)}>
            Ver relatório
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
