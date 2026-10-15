"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, Check, LoaderCircle } from "lucide-react";

import { ApiError } from "@/lib/api";
import { formatarOrigem, type RetornoComplemento } from "./complemento-captura";
import { ErroLeitura } from "./ErroLeitura";
import { destinoPorEstado } from "./jornada-vistoria";
import { buscarVistoria, submeterVistoria } from "./vistoria-service";
import type { VistoriaResponse } from "./types";

const POLL_INTERVAL_MS = 2500;
const POLL_INTERVAL_MAX_MS = 15000;
const ESPERA_LONGA_MS = 60000;
// Com a análise incremental, o checklist às vezes fica pronto quase
// instantaneamente (fotos já analisadas durante a captura) — sem um tempo
// mínimo de tela, a transição parece um pulo/bug em vez de "terminou rápido".
const TEMPO_MINIMO_TELA_MS = 1600;

interface GerandoScreenProps {
  vistoriaId: number;
  /** Depois de um esclarecimento por foto: devolve a pessoa ao ponto de origem, nunca ao relatório. */
  retomada?: { origem: { imagemId: number; indiceAchado: number }; retorno: RetornoComplemento } | null;
}

export function GerandoScreen({ vistoriaId, retomada = null }: GerandoScreenProps) {
  const retornoRetomada = retomada?.retorno ?? null;
  const origemRetomada = retomada ? formatarOrigem(retomada.origem) : null;
  const router = useRouter();
  const [vistoria, setVistoria] = useState<VistoriaResponse | null>(null);
  const [error, setError] = useState("");
  // Falha ao ler o andamento não é falha da análise: tentar de novo só relê, nunca submete.
  const [loadError, setLoadError] = useState<unknown>(null);
  const [retrying, setRetrying] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const [demorando, setDemorando] = useState(false);
  const stoppedRef = useRef(false);

  useEffect(() => {
    stoppedRef.current = false;
    const iniciadoEm = Date.now();
    let intervalo = POLL_INTERVAL_MS;
    let esperaAcumulada = 0;

    async function irRespeitandoTempoMinimo(destino: string) {
      const decorrido = Date.now() - iniciadoEm;
      const espera = Math.max(0, TEMPO_MINIMO_TELA_MS - decorrido);
      if (espera > 0) {
        await new Promise((resolve) => setTimeout(resolve, espera));
      }
      router.replace(destino);
    }

    async function poll() {
      try {
        const result = await buscarVistoria(vistoriaId);
        if (stoppedRef.current) return;
        const destino = destinoPorEstado(vistoriaId, result.status, "gerando");
        if (destino && result.status === "EM_RASCUNHO") {
          // Rascunho aberto por URL: volta às fotos sem submeter nada.
          stoppedRef.current = true;
          router.replace(destino);
          return;
        }
        setVistoria(result);
        if (destino) {
          stoppedRef.current = true;
          const aoChecklist = `/imovel/${vistoriaId}/checklist`;
          irRespeitandoTempoMinimo(
            retornoRetomada === "VERIFICACAO" && origemRetomada && destino === aoChecklist
              ? `/imovel/${vistoriaId}/verificacao?origem=${origemRetomada}`
              : destino,
          );
          return;
        }
        if (result.status === "FALHA_IA") {
          stoppedRef.current = true;
          setError("A análise não foi concluída. Você pode tentar novamente.");
          return;
        }
        if (result.status === "AGUARDANDO_IA") {
          if (esperaAcumulada >= ESPERA_LONGA_MS) setDemorando(true);
          // Intervalo crescente: uma análise longa não precisa de consulta a cada 2,5 s.
          setTimeout(poll, intervalo);
          esperaAcumulada += intervalo;
          intervalo = Math.min(Math.round(intervalo * 1.5), POLL_INTERVAL_MAX_MS);
        }
      } catch (reason: unknown) {
        if (stoppedRef.current) return;
        stoppedRef.current = true;
        setLoadError(reason ?? new Error("falha"));
      }
    }
    poll();

    return () => {
      stoppedRef.current = true;
    };
  }, [vistoriaId, router, tentativa, retornoRetomada, origemRetomada]);

  async function tentarNovamente() {
    setRetrying(true);
    setError("");
    setDemorando(false);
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

  if (loadError) {
    return <ErroLeitura reason={loadError} onTentarDeNovo={() => { setLoadError(null); setTentativa((atual) => atual + 1); }} />;
  }

  const imagens = vistoria?.imagens ?? [];
  const total = imagens.length;
  const concluidas = imagens.filter((img) => img.statusAnalise === "CONCLUIDA").length;
  const pct = total === 0 ? 0 : Math.round((concluidas / total) * 100);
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
    <main className="screen analysis-screen">
      <header className="screen__header analysis-screen__header">
        <button className="back-button" onClick={() => router.push("/")} aria-label="Voltar">
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <span className="analysis-screen__stage">ETAPA 2 DE 4</span>
        <span className="badge badge--info">{pct}%</span>
      </header>

      <div className="screen__body screen--canvas analysis-screen__body">
        <section className="analysis-hero" aria-label="Progresso da análise">
          <p>{vistoria?.endereco ?? "Análise inteligente"}</p>
          <h1>{error ? "Não deu certo desta vez" : aguardandoFotos ? "Analisando" : "Montando seu checklist"}</h1>
          <strong>{error ? error : total === 0 ? "Preparando a análise…" : `${concluidas} de ${total} fotos analisadas`}</strong>
          {demorando && !error ? (
            <p role="status">Está demorando mais que o normal. Você pode sair: a análise continua e o resultado fica na sua vistoria.</p>
          ) : null}
          <div className="analysis-hero__ring" role="img" aria-label={`${pct}% das fotos analisadas`}
            style={{ background: `conic-gradient(var(--menta2) ${pct}%, rgba(255, 255, 255, .28) ${pct}%)` }}>
            <span />
          </div>
          <div className="analysis-hero__bar" aria-hidden="true">
            <span style={{ width: `${pct}%` }} />
          </div>
          <div className="analysis-hero__tabs" aria-label="Etapas da vistoria">
            <span>Fotografar</span>
            <span className="is-active">Analisar</span>
            <span>Verificar</span>
          </div>
          {error ? (
            <button className="analysis-hero__action" disabled={retrying} onClick={tentarNovamente}>
              {retrying ? "Reenviando…" : "Tentar novamente"}
            </button>
          ) : (
            <div className="analysis-hero__action analysis-hero__action--static">
              {aguardandoFotos ? "A IA está revisando suas fotos" : "Checklist quase pronto"}
            </div>
          )}
        </section>

        <div className="analysis-screen__title">
          <h2>Ambientes</h2>
          <strong>{porAmbiente.filter(({ status }) => status === "CONCLUIDA").length} prontos</strong>
        </div>

        <div className="analysis-grid">
          {porAmbiente.map(({ ambiente, status }) => (
            <div key={ambiente.id} className={`analysis-card analysis-card--${status.toLowerCase()}`}>
              <span className="analysis-card__status" aria-hidden="true">
                {status === "PROCESSANDO" ? <LoaderCircle size={18} strokeWidth={2.4} /> : status === "FALHOU" ? <AlertTriangle size={18} strokeWidth={2.4} /> : <Check size={18} strokeWidth={2.4} />}
              </span>
              <strong>{ambiente.nome}</strong>
              <small>{status === "PROCESSANDO" ? "analisando" : status === "FALHOU" ? "falhou" : "pronto"}</small>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
