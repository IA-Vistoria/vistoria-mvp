"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Check } from "lucide-react";

import { AsyncState } from "@/components/ui/async-state";
import { ApiError } from "@/lib/api";
import { SEVERITY_BADGE_CLASS, severityVariant } from "./severity";
import { buscarVistoria, concluirRelatorio, reabrirParaNovasFotos } from "./vistoria-service";
import { formatarElementosLimpeza, listarApontamentos, resumoVerificacao } from "./apontamentos";
import type { Apontamento, LimpezaPendente, VistoriaResponse } from "./types";

interface ChecklistScreenProps {
  vistoriaId: number;
}

interface GroupedAmbiente {
  ambienteId: number;
  nome: string;
  apontamentos: Apontamento[];
  limpeza: LimpezaPendente | null;
  motivoResultado: string | null;
  fotografado: boolean;
}

export function ChecklistScreen({ vistoriaId }: ChecklistScreenProps) {
  const router = useRouter();
  const [vistoria, setVistoria] = useState<VistoriaResponse | null>(null);
  const [error, setError] = useState("");
  const [reopenError, setReopenError] = useState("");
  const [reopening, setReopening] = useState(false);
  const [formalizing, setFormalizing] = useState(false);
  const [formalizeError, setFormalizeError] = useState("");

  useEffect(() => {
    let active = true;
    buscarVistoria(vistoriaId)
      .then((result) => {
        if (!active) return;
        if (result.status === "AGUARDANDO_IA") {
          router.replace(`/imovel/${vistoriaId}/gerando`);
          return;
        }
        setVistoria(result);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível carregar o checklist.");
      });
    return () => {
      active = false;
    };
  }, [vistoriaId, router]);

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
        <AsyncState title="Carregando" description="Buscando o checklist da sua vistoria…" />
      </main>
    );
  }

  const analise = vistoria.analiseIa;
  if (!analise) {
    return (
      <main className="screen">
        <AsyncState
          title="Análise ainda não disponível"
          description="Esta vistoria ainda não tem um resultado de IA registrado."
        />
      </main>
    );
  }

  const todosApontamentos = listarApontamentos(vistoria);
  const limpezaPorAmbiente = new Map<number | null, LimpezaPendente>();
  (vistoria.limpezaPendente ?? []).forEach((lp) => {
    limpezaPorAmbiente.set(lp.ambienteId, lp);
  });

  const groups: GroupedAmbiente[] = vistoria.ambientes.map((ambiente) => {
    const apontamentosAmbiente = todosApontamentos.filter((a) => a.ambienteId === ambiente.id);
    const limpezaAmbiente = limpezaPorAmbiente.get(ambiente.id) ?? null;
    const resultado = analise?.ambientes?.find((item) => item.id === ambiente.id);
    const fotografado = vistoria.imagens.some((img) => img.ambienteId === ambiente.id);
    return {
      ambienteId: ambiente.id,
      nome: ambiente.nome,
      apontamentos: apontamentosAmbiente,
      limpeza: limpezaAmbiente,
      motivoResultado: resultado?.motivoResultado ?? null,
      fotografado,
    };
  });

  const { total: totalApontamentos, respondidos: conferidos } = resumoVerificacao(vistoria);
  const tudoConferido = conferidos === totalApontamentos;
  const atencoes = groups.reduce(
    (sum, group) => sum + group.apontamentos.filter((item) => severityVariant(item.gravidade) !== "ok").length,
    0,
  );
  const pendentes = groups.filter((group) => !group.fotografado);

  async function fotografarPendentes() {
    if (reopening) return;
    setReopening(true);
    setReopenError("");
    try {
      await reabrirParaNovasFotos(vistoriaId);
      router.push(`/imovel/${vistoriaId}/ambientes`);
    } catch (reason: unknown) {
      setReopenError(
        reason instanceof ApiError ? reason.problem.detail : "Não foi possível reabrir a vistoria para novas fotos.",
      );
      setReopening(false);
    }
  }

  async function avancar() {
    if (!tudoConferido) {
      router.push(`/imovel/${vistoriaId}/verificacao`);
      return;
    }
    if (vistoria?.status === "RELATORIO_DISPONIVEL") {
      router.push(`/imovel/${vistoriaId}/relatorio`);
      return;
    }
    if (formalizing) return;
    setFormalizing(true);
    setFormalizeError("");
    try {
      await concluirRelatorio(vistoriaId);
      router.push(`/imovel/${vistoriaId}/relatorio`);
    } catch (reason: unknown) {
      setFormalizeError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível formalizar o relatório. Tente novamente.");
      setFormalizing(false);
    }
  }

  return (
    <main className="screen checklist-screen">
      <header className="screen__header checklist-screen__header">
        <button className="back-button" onClick={() => router.push("/")} aria-label="Voltar">
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <div className="checklist-screen__stage">ETAPA 3 DE 4 · VERIFICAR</div>
      </header>

      <div className="screen__body screen--canvas checklist-screen__body">
        <section className="checklist-hero" aria-label="Resumo do checklist">
          <p>{vistoria.endereco}</p>
          <h1>Checklist da vistoria</h1>
          <strong>{tudoConferido ? "Tudo conferido" : `${totalApontamentos} ${totalApontamentos === 1 ? "ponto para conferir" : "pontos para conferir"}`}</strong>
          <span className={`checklist-hero__ring${tudoConferido ? " is-done" : ""}`} role="img" aria-label={tudoConferido ? "Todos os pontos conferidos" : "Pontos ainda pendentes"}>
            {tudoConferido ? <Check size={32} strokeWidth={3} aria-hidden="true" /> : <span className="checklist-hero__dot" />}
          </span>
          <div className="checklist-hero__tabs" aria-label="Etapas da vistoria">
            <span>Fotografar</span>
            <span> Analisar</span>
            <span className="is-active">Verificar</span>
          </div>
          <button className="checklist-hero__action" disabled={formalizing} onClick={avancar}>
            {formalizing ? "Finalizando..." : tudoConferido ? (vistoria.status === "RELATORIO_DISPONIVEL" ? "Ver relatório" : "Finalizar vistoria") : "Continuar verificação"}
          </button>
          {formalizeError ? <div className="form-alert" role="alert" style={{ marginTop: 10 }}>{formalizeError}</div> : null}
        </section>

        <div className="checklist-summary">
          <span>{conferidos} de {totalApontamentos} conferidos</span>
          {atencoes > 0 ? <span className="badge badge--warn">{atencoes} atenções</span> : <span className="badge badge--ok">Tudo certo</span>}
        </div>

        {pendentes.length > 0 ? (
          vistoria.status === "RELATORIO_DISPONIVEL" ? (
            <div className="card checklist-pending" style={{ borderColor: "var(--border)", background: "var(--surface-muted)" }}>
              <p style={{ fontSize: 13.5, fontWeight: 700, color: "var(--text-primary)" }}>
                {pendentes.length === 1
                  ? `${pendentes[0].nome} ficou sem foto nesta vistoria`
                  : `${pendentes.length} ambientes ficaram sem foto nesta vistoria`}
              </p>
              <p style={{ marginTop: 6, fontSize: 12.8, lineHeight: 1.55, color: "var(--text-secondary)" }}>
                Este relatório já foi formalizado. Para fotografar os ambientes que faltaram, crie uma nova vistoria.
              </p>
            </div>
          ) : (
            <div className="card checklist-pending" style={{ borderColor: "var(--warning-border)", background: "var(--warning-bg)" }}>
              <p style={{ fontSize: 13.5, fontWeight: 700, color: "var(--warning-text)" }}>
                {pendentes.length === 1
                  ? `${pendentes[0].nome} ficou sem foto nesta vistoria`
                  : `${pendentes.length} ambientes ficaram sem foto nesta vistoria`}
              </p>
              <p style={{ marginTop: 6, fontSize: 12.8, lineHeight: 1.55, color: "#7a4a06" }}>
                Dá pra voltar e fotografar agora — isso reabre a vistoria. Só as fotos novas serão analisadas e suas respostas continuam salvas.
              </p>
              <button
                type="button"
                className="button button--secondary"
                style={{ marginTop: 10, width: "auto", padding: "9px 14px" }}
                disabled={reopening}
                onClick={fotografarPendentes}
              >
                {reopening ? "Reabrindo..." : "Fotografar ambientes pendentes"}
              </button>
              {reopenError ? <div className="form-alert" role="alert" style={{ marginTop: 10 }}>{reopenError}</div> : null}
            </div>
          )
        ) : null}

        {groups.map((group) => (
          <div key={group.ambienteId} className="checklist-group" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <p className="checklist-group__title" style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--text-secondary)", marginTop: 6 }}>
              {group.nome}
            </p>
            {!group.fotografado ? (
              <div className="card">
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
                  <span style={{ fontSize: 14, fontWeight: 700 }}>Ainda não fotografado</span>
                  <span className="badge badge--warn">Pendente</span>
                </div>
                <p style={{ marginTop: 6, fontSize: 12.8, lineHeight: 1.55, color: "var(--text-secondary)" }}>
                  Esta vistoria foi enviada antes de fotografar este ambiente — confira pessoalmente no local.
                </p>
              </div>
            ) : group.apontamentos.length === 0 && !group.limpeza ? (
              <div className="card">
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
                  <span style={{ fontSize: 14, fontWeight: 700 }}>Sem apontamentos nesta área</span>
                  <span className="badge badge--ok">Sem apontamentos</span>
                </div>
                <p style={{ marginTop: 6, fontSize: 12.8, lineHeight: 1.55, color: "var(--text-secondary)" }}>
                  {group.motivoResultado || "Nada chamou atenção nas fotos enviadas."}
                </p>
              </div>
            ) : (
              <>
                {group.limpeza && (
                  <div className="card checklist-item">
                    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
                      <span style={{ fontSize: 14, fontWeight: 700, letterSpacing: "-0.01em" }}>
                        Limpeza final pendente: {formatarElementosLimpeza(group.limpeza.elementos)}
                      </span>
                    </div>
                  </div>
                )}
                {group.apontamentos.map((apontamento) => {
                  const variant = severityVariant(apontamento.gravidade);
                  const status =
                    apontamento.decisao === "CONCORDO" || apontamento.decisao === "CONFIRMADO"
                      ? "Registrado"
                      : apontamento.decisao === "CONTESTO" || apontamento.decisao === "REJEITADO"
                        ? "Contestado"
                        : apontamento.decisao
                          ? "Contexto adicional"
                          : "Pendente";
                  const imgRep = vistoria.analiseIa?.imagens?.find((i) => i.imagemId === apontamento.representante.imagemId);
                  const achadoRep = imgRep?.achados?.find((a) => a.indice === apontamento.representante.indiceAchado);
                  const descricao = achadoRep?.descricao || apontamento.titulo;
                  return (
                    <div key={apontamento.id} className="card checklist-item">
                      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
                        <span style={{ fontSize: 14, fontWeight: 700, letterSpacing: "-0.01em" }}>{apontamento.titulo}</span>
                        <span className={apontamento.respondido ? "badge badge--ok" : SEVERITY_BADGE_CLASS[variant]}>{status}</span>
                      </div>
                      <p style={{ marginTop: 6, fontSize: 12.8, lineHeight: 1.55, color: "var(--text-secondary)" }}>{descricao}</p>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        ))}

        <div className="checklist-limitations" style={{ background: "var(--primary-light)", border: "1px solid #99E2D5", borderRadius: "var(--radius-lg)", padding: 14 }}>
          <p style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--primary)" }}>
            Fora do alcance da IA
          </p>
          <p style={{ marginTop: 6, fontSize: 13, lineHeight: 1.55, color: "#115E59" }}>
            Elétrica e hidráulica não dá para avaliar por foto. Confira esses pontos manualmente no local.
          </p>
        </div>
      </div>

      {!tudoConferido ? (
        <div className="screen__footer">
          <button className="button button--primary" onClick={avancar}>Continuar verificação guiada</button>
        </div>
      ) : null}
    </main>
  );
}
