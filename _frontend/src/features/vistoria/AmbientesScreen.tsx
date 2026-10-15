"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type CSSProperties } from "react";
import { AlertTriangle, ArrowLeft, Calendar, Check, Circle, LoaderCircle, MoreVertical } from "lucide-react";

import { AsyncState } from "@/components/ui/async-state";
import { ApiError } from "@/lib/api";
import { ErroLeitura } from "./ErroLeitura";
import { destinoPorEstado } from "./jornada-vistoria";
import { EditarEnderecoSheet } from "./EditarEnderecoSheet";
import { baixarIcs } from "./calendario";
import { resumirEvidencias, type SituacaoEvidencia } from "./resumo-evidencias";
import type { AnalisesPorImagem } from "./roteiro-captura";
import { alterarDadosVistoria, buscarAnalisesAmbiente, buscarVistoria, excluirVistoria, submeterVistoria } from "./vistoria-service";
import type { AmbienteVistoria, VistoriaResponse } from "./types";
import { AmbienteIcone } from "./AmbienteIcone";

// Só evidência suficiente ganha a marca de concluído; foto enviada sem
// qualidade conhecida ou insuficiente não é apresentada como pronta.
const CARTAO_POR_SITUACAO: Record<
  SituacaoEvidencia,
  { classe: string; icone: typeof Check; acao: string; legenda: string | null }
> = {
  SEM_FOTOS: { classe: "is-pending", icone: Circle, acao: "Fotografar", legenda: null },
  EM_ANALISE: { classe: "is-processing", icone: LoaderCircle, acao: "Revisitar", legenda: "Analisando…" },
  SUFICIENTE: { classe: "is-complete", icone: Check, acao: "Revisitar", legenda: null },
  FALHA: { classe: "is-failed", icone: AlertTriangle, acao: "Revisitar", legenda: "tentar de novo" },
  INSUFICIENTE: { classe: "is-failed", icone: AlertTriangle, acao: "Refazer foto em", legenda: "refazer foto" },
  QUALIDADE_DESCONHECIDA: { classe: "is-pending", icone: Circle, acao: "Revisitar", legenda: "foto enviada" },
};

interface AmbientesScreenProps {
  vistoriaId: number;
}

export function AmbientesScreen({ vistoriaId }: AmbientesScreenProps) {
  const router = useRouter();
  const [vistoria, setVistoria] = useState<VistoriaResponse | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [tentativa, setTentativa] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [menuAberto, setMenuAberto] = useState(false);
  const [editandoEndereco, setEditandoEndereco] = useState(false);
  const [mountedAt] = useState(() => Date.now());
  const [analises, setAnalises] = useState<AnalisesPorImagem>({});

  useEffect(() => {
    let active = true;
    buscarVistoria(vistoriaId)
      .then((result) => {
        if (!active) return;
        const destino = destinoPorEstado(vistoriaId, result.status, "ambientes");
        if (destino) {
          router.replace(destino);
          return;
        }
        setLoadError(null);
        setVistoria(result);
      })
      .catch((reason: unknown) => {
        if (active) setLoadError(reason ?? new Error("falha"));
      });
    return () => {
      active = false;
    };
  }, [vistoriaId, router, tentativa]);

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

  // A qualidade de cada foto (suficiente/insuficiente) só vem pela análise
  // incremental do ambiente. Recarrega quando muda o conjunto de fotos
  // concluídas; falha de leitura deixa a qualidade desconhecida, nunca "pronta".
  const chaveConcluidas = (vistoria?.imagens ?? [])
    .filter((img) => img.statusAnalise === "CONCLUIDA" && img.ambienteId !== null)
    .map((img) => `${img.ambienteId}:${img.id}`)
    .join(",");

  useEffect(() => {
    if (!chaveConcluidas) return;
    let active = true;
    const ambienteIds = [...new Set(chaveConcluidas.split(",").map((par) => Number(par.split(":")[0])))];
    Promise.allSettled(ambienteIds.map((ambienteId) => buscarAnalisesAmbiente(vistoriaId, ambienteId))).then((resultados) => {
      if (!active) return;
      const novas: AnalisesPorImagem = {};
      resultados.forEach((resultado) => {
        if (resultado.status !== "fulfilled") return;
        resultado.value.forEach((item) => {
          novas[item.imagemId] = item.analise;
        });
      });
      setAnalises((atuais) => ({ ...atuais, ...novas }));
    });
    return () => {
      active = false;
    };
  }, [vistoriaId, chaveConcluidas]);

  if (loadError) {
    return <ErroLeitura reason={loadError} onTentarDeNovo={() => { setLoadError(null); setTentativa((t) => t + 1); }} />;
  }

  if (!vistoria) {
    return (
      <main className="screen">
        <AsyncState title="Carregando" description="Buscando o roteiro da sua vistoria…" />
      </main>
    );
  }

  const resumo = resumirEvidencias(vistoria, analises);
  const resumoDe = (ambienteId: number) => resumo.ambientes.find((item) => item.ambienteId === ambienteId);
  const fotosVisaoGeral = (ambienteId: number) => resumoDe(ambienteId)?.geraisEnviadas ?? 0;
  const precisamNovaFoto = resumo.ambientes.filter(
    (item) => item.geraisEnviadas > 0 && (item.situacao === "INSUFICIENTE" || item.situacao === "FALHA"),
  ).length;

  const done = vistoria.ambientes.filter((ambiente) => fotosVisaoGeral(ambiente.id) > 0);
  const pending = vistoria.ambientes.filter((ambiente) => fotosVisaoGeral(ambiente.id) === 0);
  // O anel só desenha a fração de ambientes com foto; o texto é sempre a contagem (nada de "100%").
  const fracaoVisual = vistoria.ambientes.length ? Math.round((done.length / vistoria.ambientes.length) * 100) : 0;
  const contagem = `${done.length}/${vistoria.ambientes.length}`;
  const allDone = pending.length === 0;
  const temDataFutura = Boolean(
    vistoria.dataVistoria && new Date(vistoria.dataVistoria).getTime() > mountedAt,
  );

  function openRoom(ambiente: AmbienteVistoria) {
    // Consultar o chat e usar a galeria não dependem da câmera: a orientação
    // aparece só quando a pessoa pede para fotografar (CapturaScreen).
    router.push(`/imovel/${vistoriaId}/captura/${ambiente.id}`);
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

  async function handleExcluir() {
    if (!vistoria) return;
    setMenuAberto(false);
    const msg = vistoria.status === "RELATORIO_DISPONIVEL"
      ? "Tem certeza que deseja excluir esta vistoria? O relatório em PDF também será apagado. Baixe antes, se precisar."
      : "Tem certeza que deseja excluir esta vistoria? Todas as fotos e dados serão apagados.";
    if (!window.confirm(msg)) return;
    try {
      await excluirVistoria(vistoriaId);
      router.replace("/?aviso=" + encodeURIComponent("Vistoria excluída"));
    } catch (reason: unknown) {
      setError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível excluir a vistoria.");
    }
  }

  async function handleSalvarEndereco(
    novoEndereco: string,
    novaDataVistoria: string | null,
  ) {
    if (!vistoria) return;
    const atualizada = await alterarDadosVistoria(vistoria.id, {
      version: vistoria.version,
      endereco: novoEndereco,
      dataVistoria: novaDataVistoria,
    });
    setVistoria(atualizada);
    setEditandoEndereco(false);
  }

  return (
    <main className="screen environments-screen">
      <header className="screen__header environments-screen__header">
        <button className="back-button" onClick={() => router.push("/")} aria-label="Voltar">
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <span className="environments-screen__stage">Etapa 1 de 4</span>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {temDataFutura && (
            <button
              type="button"
              className="button button--secondary"
              style={{ padding: "4px 10px", fontSize: 13, height: 32, display: "inline-flex", alignItems: "center", gap: 4 }}
              onClick={() =>
                baixarIcs({
                  id: vistoria.id,
                  endereco: vistoria.endereco,
                  inicio: vistoria.dataVistoria!,
                })
              }
              aria-label="Adicionar ao calendário"
              title="Adicionar ao calendário"
            >
              <Calendar size={14} aria-hidden="true" />
              <span>Calendário</span>
            </button>
          )}
          <button
            type="button"
            className="button button--secondary"
            style={{ padding: "4px 10px", fontSize: 13, height: 32 }}
            onClick={() => setEditandoEndereco(true)}
          >
            Editar
          </button>
          <span className="badge badge--info" aria-label={`${done.length} de ${vistoria.ambientes.length} ambientes com foto`}>{contagem}</span>
          <div style={{ position: "relative" }}>
            <button
              type="button"
              className="button button--secondary"
              style={{ width: 34, height: 34, padding: 0, display: "inline-flex", alignItems: "center", justifyContent: "center" }}
              onClick={() => setMenuAberto((prev) => !prev)}
              aria-label="Mais opções"
            >
              <MoreVertical size={18} aria-hidden="true" />
            </button>
            {menuAberto ? (
              <div
                style={{
                  position: "absolute",
                  right: 0,
                  top: "100%",
                  marginTop: 6,
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  borderRadius: 8,
                  boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                  zIndex: 20,
                  minWidth: 160,
                  padding: 4,
                }}
              >
                <Link
                  href={`/imovel/${vistoria.id}/plano`}
                  style={{
                    display: "block",
                    width: "100%",
                    textAlign: "left",
                    padding: "8px 12px",
                    background: "none",
                    border: "none",
                    color: "var(--ink)",
                    fontSize: 13,
                    fontWeight: 500,
                    textDecoration: "none",
                    borderRadius: 4,
                  }}
                  onClick={() => setMenuAberto(false)}
                >
                  Editar ambientes
                </Link>
                <button
                  type="button"
                  style={{
                    width: "100%",
                    textAlign: "left",
                    padding: "8px 12px",
                    background: "none",
                    border: "none",
                    color: "var(--danger, #dc2626)",
                    fontSize: 13,
                    fontWeight: 500,
                    cursor: "pointer",
                    borderRadius: 4,
                  }}
                  onClick={handleExcluir}
                >
                  Excluir vistoria
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <div className="screen__body screen--canvas environments-screen__body">
        <section className="environment-hero" aria-label="Progresso da vistoria">
          <p>Seu imóvel · roteiro de {vistoria.ambientes.length} {vistoria.ambientes.length === 1 ? "ambiente" : "ambientes"}</p>
          <div className="environment-hero__headline">
            <div>
              <h1>{vistoria.endereco}</h1>
              <strong>
                {!allDone
                  ? `${done.length} de ${vistoria.ambientes.length} ambientes fotografados`
                  : precisamNovaFoto > 0
                    ? `${precisamNovaFoto} ${precisamNovaFoto === 1 ? "ambiente precisa" : "ambientes precisam"} de nova foto`
                    : "Todos os ambientes fotografados"}
              </strong>
            </div>
            <div className="environment-hero__ring" style={{ "--progress": `${fracaoVisual}%` } as CSSProperties}>
              <span>{contagem}</span>
            </div>
          </div>
          <div className="environment-hero__tabs" aria-label="Etapas da vistoria">
            <span className="is-active">Fotografar</span>
            <span>Analisar</span>
            <span>Verificar</span>
          </div>
          <button
            className="environment-hero__action"
            onClick={() => allDone ? gerarChecklist(false) : openRoom(pending[0])}
            disabled={busy}
          >
            {busy ? "Enviando…" : allDone ? "Gerar meu checklist" : `Continuar: ${pending[0].nome}`}
          </button>
        </section>

        <div className="environments-screen__title">
          <h2>Ambientes</h2>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <Link
              href={`/imovel/${vistoria.id}/plano`}
              style={{ fontSize: 13, color: "var(--teal)", textDecoration: "underline", fontWeight: 600 }}
            >
              Editar ambientes
            </Link>
            <strong>{done.length} de {vistoria.ambientes.length}</strong>
          </div>
        </div>

        <div className="environment-grid">
          {vistoria.ambientes.map((ambiente) => {
            const status: SituacaoEvidencia = fotosVisaoGeral(ambiente.id) > 0
              ? resumoDe(ambiente.id)?.situacao ?? "QUALIDADE_DESCONHECIDA"
              : "SEM_FOTOS";
            const isNext = pending[0]?.id === ambiente.id;
            // Itens dispensados (inexistentes no ambiente) saem do denominador.
            const itens = resumoDe(ambiente.id)?.itens;
            const itensAplicaveis = itens ? itens.total - itens.dispensados : 0;
            const visual = CARTAO_POR_SITUACAO[status];
            const IconeStatus = visual.icone;
            const cardClass = status === "SEM_FOTOS" ? (isNext ? "is-next" : "is-pending") : visual.classe;
            return (
              <button
                key={ambiente.id}
                type="button"
                onClick={() => openRoom(ambiente)}
                className={`environment-card ${cardClass}`}
                aria-label={`${visual.acao} ${ambiente.nome}`}
              >
                {/* Identidade do cômodo em destaque; o estado (feito, próximo, pendente) vira um selo no canto. */}
                <span className="environment-card__topo">
                  <AmbienteIcone nome={ambiente.nome} />
                  <span className="environment-card__status">
                    <IconeStatus size={15} strokeWidth={2.6} aria-hidden="true" />
                  </span>
                </span>
                <strong>{ambiente.nome}</strong>
                {visual.legenda ? <small>{visual.legenda}</small> : null}
                {status === "SUFICIENTE" && itensAplicaveis > 0 ? (
                  <small>{itens!.cobertos} de {itensAplicaveis} itens registrados</small>
                ) : null}
              </button>
            );
          })}
        </div>

        {emAndamento ? (
          <div className="environment-analysis-note">
            <div className="progress-bar progress-bar--indeterminate" style={{ height: 6 }}>
              <div className="progress-bar__fill" />
            </div>
            <p>Terminando de analisar {imagensEmAndamento} {imagensEmAndamento === 1 ? "foto" : "fotos"}.</p>
          </div>
        ) : null}
        {error ? <div className="form-alert" role="alert">{error}</div> : null}
      </div>

      {!allDone && done.length > 0 ? (
        <div className="screen__footer">
          <button className="button button--secondary" disabled={busy} onClick={() => gerarChecklist(true)}>
            {busy ? "Enviando…" : "Gerar checklist com o que já tenho"}
          </button>
        </div>
      ) : null}

      {editandoEndereco ? (
        <EditarEnderecoSheet
          enderecoAtual={vistoria.endereco}
          dataVistoriaAtual={vistoria.dataVistoria}
          onSalvar={handleSalvarEndereco}
          onClose={() => setEditandoEndereco(false)}
        />
      ) : null}
    </main>
  );
}
