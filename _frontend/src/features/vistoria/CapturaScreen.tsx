"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { AsyncState } from "@/components/ui/async-state";
import { ApiError } from "@/lib/api";
import { enviarImagem, buscarVistoria } from "./vistoria-service";
import type { AmbienteVistoria, CategoriaEvidencia, VistoriaResponse } from "./types";

interface CapturaScreenProps {
  vistoriaId: number;
  ambienteId: number;
}

type ChatMessage =
  | { k: "ai"; text: string }
  | { k: "me"; text: string }
  | { k: "typing" }
  | { k: "shots"; shots: string[] };

function artigo(nome: string): string {
  return /^(Sala|Cozinha|Su|Área|Sacada|Garagem)/.test(nome) ? `a ${nome.toLowerCase()}` : `o ${nome.toLowerCase()}`;
}

export function CapturaScreen({ vistoriaId, ambienteId }: CapturaScreenProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatRef = useRef<HTMLDivElement>(null);

  const [vistoria, setVistoria] = useState<VistoriaResponse | null>(null);
  const [ambiente, setAmbiente] = useState<AmbienteVistoria | null>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [stepDone, setStepDone] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");

  function push(message: ChatMessage) {
    setMessages((current) => [...current, message]);
  }

  function typing(callback: () => void, ms = 1100) {
    push({ k: "typing" });
    setTimeout(() => {
      setMessages((current) => current.filter((m) => m.k !== "typing"));
      callback();
    }, ms);
  }

  function openStep(targetStep: 1 | 2, nome: string) {
    setMessages([]);
    setStepDone(false);
    if (targetStep === 1) {
      push({ k: "ai", text: `Vamos fotografar ${artigo(nome)}. Comece pela visão geral: uma foto de cada parede, o piso e o teto.` });
      setTimeout(() => push({ k: "ai", text: "Sem pressa. Se alguma foto não ficar boa, você pode enviar de novo antes de concluir." }), 500);
    } else {
      push({ k: "ai", text: "Agora os cantos, rodapés, tomadas e o batente da porta." });
    }
  }

  useEffect(() => {
    let active = true;
    buscarVistoria(vistoriaId)
      .then((result) => {
        if (!active) return;
        const found = result.ambientes.find((item) => item.id === ambienteId);
        if (!found) {
          setLoadError("Este ambiente não pertence a esta vistoria.");
          return;
        }
        const hasVisaoGeral = result.imagens.some((img) => img.ambienteId === ambienteId && img.categoria === "VISAO_GERAL");
        setVistoria(result);
        setAmbiente(found);
        const startStep = hasVisaoGeral ? 2 : 1;
        setStep(startStep);
        openStep(startStep, found.nome);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setLoadError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível carregar este ambiente.");
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vistoriaId, ambienteId]);

  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [messages]);

  function triggerShoot() {
    fileInputRef.current?.click();
  }

  async function onFilesSelected(files: FileList | null) {
    if (!files || files.length === 0 || !ambiente) return;
    const selected = Array.from(files);
    const categoria: CategoriaEvidencia = step === 1 ? "VISAO_GERAL" : "DETALHE";
    const thumbnails = selected.map((file) => URL.createObjectURL(file));

    setBusy(true);
    setError("");
    try {
      let lastVistoria: VistoriaResponse | null = null;
      for (const file of selected) {
        lastVistoria = await enviarImagem(vistoriaId, ambienteId, categoria, file);
      }
      if (lastVistoria) setVistoria(lastVistoria);

      push({ k: "shots", shots: thumbnails });
      push({ k: "me", text: `${selected.length} ${selected.length === 1 ? "foto enviada" : "fotos enviadas"}` });

      typing(() => {
        if (step === 1) {
          setStep(2);
          push({ k: "ai", text: "Agora os cantos, rodapés, tomadas e o batente da porta." });
        } else {
          push({ k: "ai", text: `Fotos registradas. Você pode concluir ${artigo(ambiente.nome)} ou enviar mais fotos.` });
          setStepDone(true);
        }
        setBusy(false);
      });
    } catch (reason: unknown) {
      setError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível enviar as fotos. Tente novamente.");
      setBusy(false);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  if (loadError) {
    return (
      <main className="screen">
        <AsyncState role="alert" title="Não foi possível continuar" description={loadError} />
      </main>
    );
  }

  if (!vistoria || !ambiente) {
    return (
      <main className="screen">
        <AsyncState title="Carregando" description="Preparando a captura deste ambiente…" />
      </main>
    );
  }

  const pct = vistoria.ambientes.length
    ? Math.round((vistoria.ambientes.filter((a) => vistoria.imagens.some((img) => img.ambienteId === a.id && img.categoria === "VISAO_GERAL")).length / vistoria.ambientes.length) * 100)
    : 0;

  return (
    <main className="screen">
      <header className="screen__header">
        <button className="back-button" onClick={() => router.push(`/imovel/${vistoriaId}/ambientes`)} aria-label="Voltar">
          ‹
        </button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 700 }}>{ambiente.nome}</div>
          <div style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>Etapa 1 de 4 · Fotografar</div>
        </div>
        <span className="badge badge--info">{pct}%</span>
      </header>

      <div ref={chatRef} className="chat">
        {messages.map((message, index) => {
          if (message.k === "ai") return <div key={index} className="chat-bubble chat-bubble--ai">{message.text}</div>;
          if (message.k === "me") return <div key={index} className="chat-bubble chat-bubble--me">{message.text}</div>;
          if (message.k === "typing") {
            return (
              <div key={index} className="chat-typing">
                <span />
                <span />
                <span />
              </div>
            );
          }
          return (
            <div key={index} style={{ width: "86%", marginLeft: "auto", display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6 }}>
              {message.shots.map((src, shotIndex) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={shotIndex} src={src} alt="" style={{ aspectRatio: "1", borderRadius: 9, objectFit: "cover", width: "100%" }} />
              ))}
            </div>
          );
        })}
      </div>

      <div className="screen__footer">
        {error ? <div className="form-alert" role="alert">{error}</div> : null}
        {busy ? (
          <p style={{ textAlign: "center", fontSize: 12.5, color: "var(--text-secondary)", padding: 12 }}>enviando fotos…</p>
        ) : stepDone ? (
          <>
            <button className="button button--primary" onClick={() => router.push(`/imovel/${vistoriaId}/ambientes`)}>
              Concluir {ambiente.nome}
            </button>
            <button className="button button--secondary" onClick={triggerShoot}>
              Tirar mais fotos
            </button>
          </>
        ) : (
          <button className="button button--primary" onClick={triggerShoot}>
            {step === 1 ? "Tirar fotos da visão geral" : "Tirar fotos de detalhe"}
          </button>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        multiple
        style={{ display: "none" }}
        onChange={(event) => onFilesSelected(event.target.files)}
      />
    </main>
  );
}
