"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type CSSProperties } from "react";
import { ArrowLeft, Check } from "lucide-react";

import { AsyncState } from "@/components/ui/async-state";
import { ApiError } from "@/lib/api";
import { SEVERITY_LABEL, severityVariant } from "./severity";
import { AmbienteIcone } from "./AmbienteIcone";
import { EtiquetasGravidade } from "./EtiquetasGravidade";
import { contarPorGravidade } from "./resumo-gravidade";
import { buscarCapacidadesCaptura, buscarVistoria, concluirRelatorio, reabrirParaNovasFotos } from "./vistoria-service";
import { formatarElementosLimpeza, listarApontamentos, resumoVerificacao } from "./apontamentos";
import { resumirEvidencias, type SituacaoEvidencia } from "./resumo-evidencias";
import { ErroLeitura } from "./ErroLeitura";
import { destinoPorEstado } from "./jornada-vistoria";
import { RevisaoFinalDialog, type LacunaRevisao, type ResumoRevisaoFinal } from "./RevisaoFinalDialog";
import { EsclarecerPorFoto } from "./EsclarecerPorFoto";
import { resumoEsclarecimentos, type PontoComplementavel } from "./complemento-captura";
import { classificarDecisao, ROTULO_LEITURA, type LeituraDecisao } from "./verification-options";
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
  situacao: SituacaoEvidencia;
}

// Ambiente fotografado sem apontamentos só recebe selo positivo quando há
// evidência suficiente; nos demais casos a ausência de achado é uma lacuna.
const SEM_APONTAMENTOS_POR_SITUACAO: Partial<
  Record<SituacaoEvidencia, { titulo: string; selo: string; texto: string }>
> = {
  INSUFICIENTE: {
    titulo: "Fotos insuficientes para avaliar",
    selo: "Lacuna",
    texto: "As fotos deste ambiente não permitiram avaliação. Confira pessoalmente no local.",
  },
  FALHA: {
    titulo: "Análise das fotos não concluída",
    selo: "Lacuna",
    texto: "Não foi possível analisar as fotos deste ambiente. Confira pessoalmente no local.",
  },
  EM_ANALISE: {
    titulo: "Fotos ainda em análise",
    selo: "Em análise",
    texto: "O resultado deste ambiente ainda não está disponível.",
  },
  QUALIDADE_DESCONHECIDA: {
    titulo: "Qualidade das fotos não informada",
    selo: "Sem confirmação",
    texto: "Nenhum apontamento foi registrado, mas a análise não informou se as fotos permitiam avaliar este ambiente.",
  },
};

export function ChecklistScreen({ vistoriaId }: ChecklistScreenProps) {
  const router = useRouter();
  const [vistoria, setVistoria] = useState<VistoriaResponse | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [tentativa, setTentativa] = useState(0);
  const [reopenError, setReopenError] = useState("");
  const [reopening, setReopening] = useState(false);
  const [formalizing, setFormalizing] = useState(false);
  const [formalizeError, setFormalizeError] = useState("");
  const [revisandoFinal, setRevisandoFinal] = useState(false);
  const [capacidadeComplemento, setCapacidadeComplemento] = useState(false);

  // Capacidade desconhecida ou recusada mantém a lista exatamente como era (sem foto de detalhe).
  useEffect(() => {
    let ativo = true;
    Promise.resolve(buscarCapacidadesCaptura(vistoriaId))
      .then((capacidades) => { if (ativo) setCapacidadeComplemento(capacidades?.complementoFotografico === true); })
      .catch(() => { if (ativo) setCapacidadeComplemento(false); });
    return () => { ativo = false; };
  }, [vistoriaId]);

  useEffect(() => {
    let active = true;
    buscarVistoria(vistoriaId)
      .then((result) => {
        if (!active) return;
        const destino = destinoPorEstado(vistoriaId, result.status, "checklist");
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

  if (loadError) {
    return <ErroLeitura reason={loadError} onTentarDeNovo={() => { setLoadError(null); setTentativa((t) => t + 1); }} />;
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
  const resumoEvidencias = resumirEvidencias(vistoria);
  const limpezaPorAmbiente = new Map<number | null, LimpezaPendente>();
  (vistoria.limpezaPendente ?? []).forEach((lp) => {
    limpezaPorAmbiente.set(lp.ambienteId, lp);
  });

  const groups: GroupedAmbiente[] = vistoria.ambientes.map((ambiente) => {
    const apontamentosAmbiente = todosApontamentos.filter((a) => a.ambienteId === ambiente.id);
    const limpezaAmbiente = limpezaPorAmbiente.get(ambiente.id) ?? null;
    const resultado = analise?.ambientes?.find((item) => item.id === ambiente.id);
    const evidencias = resumoEvidencias.ambientes.find((item) => item.ambienteId === ambiente.id);
    const fotografado = (evidencias?.enviadas ?? 0) > 0;
    return {
      ambienteId: ambiente.id,
      nome: ambiente.nome,
      apontamentos: apontamentosAmbiente,
      limpeza: limpezaAmbiente,
      motivoResultado: resultado?.motivoResultado ?? null,
      fotografado,
      situacao: evidencias?.situacao ?? "SEM_FOTOS",
    };
  });

  const { total: totalApontamentos, respondidos: conferidos } = resumoVerificacao(vistoria);
  const tudoConferido = conferidos === totalApontamentos;
  // Mesmo vocabulário e mesma conta do relatório: Atenção ≠ Checar (antes "N atenções" somava as duas).
  const contagemGravidade = contarPorGravidade(groups.flatMap((group) => group.apontamentos));
  const pendentes = groups.filter((group) => !group.fotografado);
  // Lacuna = ambiente sem foto ou sem apontamentos e sem evidência suficiente
  // (o mesmo critério do cartão de alerta exibido no grupo).
  const gruposComLacuna = groups.filter(
    (group) => !group.fotografado
      || (group.apontamentos.length === 0 && !group.limpeza && group.situacao !== "SUFICIENTE"),
  );
  const lacunas = gruposComLacuna.length;

  const leituraDe = (apontamento: Apontamento): LeituraDecisao => {
    const { imagemId, indiceAchado } = apontamento.representante;
    const manifestacao = vistoria.manifestacoes.find((m) => m.imagemId === imagemId && m.indiceAchado === indiceAchado);
    return classificarDecisao(manifestacao?.decisao ?? apontamento.decisao, manifestacao?.contexto);
  };
  const leituras = todosApontamentos.map(leituraDe);
  const contar = (leitura: LeituraDecisao) => leituras.filter((item) => item === leitura).length;
  const semLacunas = lacunas === 0 && contar("NAO_AVALIADO") === 0;
  const motivoLacuna = (group: GroupedAmbiente): string =>
    !group.fotografado ? "sem fotos"
      : group.situacao === "INSUFICIENTE" ? "com fotos insuficientes"
        : group.situacao === "FALHA" ? "com análise não concluída"
          : group.situacao === "EM_ANALISE" ? "com fotos ainda em análise"
            : "sem qualidade das fotos informada";
  const resumoFinal: ResumoRevisaoFinal = {
    ambientesTotal: resumoEvidencias.total,
    ambientesComEvidencia: resumoEvidencias.comEvidenciaSuficiente,
    lacunas: gruposComLacuna.map((group): LacunaRevisao => ({ ambienteNome: group.nome, motivo: motivoLacuna(group) })),
    confirmados: contar("CONFIRMADO"),
    contestados: contar("CONTESTADO"),
    comContexto: contar("CONTEXTO"),
    naoAvaliados: contar("NAO_AVALIADO"),
    ...resumoEsclarecimentos(analise),
  };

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
    // Formalizar é irreversível: primeiro a pessoa revisa cobertura e respostas.
    setRevisandoFinal(true);
  }

  async function formalizar() {
    if (formalizing) return;
    setFormalizing(true);
    setFormalizeError("");
    try {
      await concluirRelatorio(vistoriaId);
      router.push(`/imovel/${vistoriaId}/relatorio`);
    } catch (reason: unknown) {
      setFormalizeError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível formalizar o relatório. Tente novamente.");
      setFormalizing(false);
      setRevisandoFinal(false);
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
          <strong>{tudoConferido ? "Respostas registradas" : `${totalApontamentos} ${totalApontamentos === 1 ? "ponto para conferir" : "pontos para conferir"}`}</strong>
          <span
            className={`checklist-hero__ring${tudoConferido && semLacunas ? " is-done" : ""}`}
            role="img"
            style={{ "--progresso": `${totalApontamentos > 0 ? Math.round((conferidos / totalApontamentos) * 100) : 100}%` } as CSSProperties}
            aria-label={!tudoConferido ? `${conferidos} de ${totalApontamentos} respostas registradas` : semLacunas ? "Todas as respostas registradas" : "Respostas registradas, com lacunas na vistoria"}
          >
            {tudoConferido && semLacunas ? <Check size={32} strokeWidth={3} aria-hidden="true" /> : <span aria-hidden="true">{conferidos}/{totalApontamentos}</span>}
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
          <span>{conferidos} de {totalApontamentos} respostas registradas</span>
          {contar("NAO_AVALIADO") > 0 ? (
            <span className="badge badge--warn">
              {contar("NAO_AVALIADO")} {contar("NAO_AVALIADO") === 1 ? "não avaliado" : "não avaliados"}
            </span>
          ) : null}
          <EtiquetasGravidade contagem={contagemGravidade} className="checklist-summary__gravidade" />
          {lacunas > 0 ? (
            <span className="badge badge--warn">{lacunas} {lacunas === 1 ? "ambiente com lacuna" : "ambientes com lacunas"}</span>
          ) : contagemGravidade.total === 0 ? (
            <span className="badge badge--ok">Sem apontamentos</span>
          ) : null}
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
              <AmbienteIcone nome={group.nome} />
              <span>{group.nome}</span>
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
            ) : group.apontamentos.length === 0 && !group.limpeza && SEM_APONTAMENTOS_POR_SITUACAO[group.situacao] ? (
              <div className="card">
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
                  <span style={{ fontSize: 14, fontWeight: 700 }}>{SEM_APONTAMENTOS_POR_SITUACAO[group.situacao]!.titulo}</span>
                  <span className="badge badge--warn">{SEM_APONTAMENTOS_POR_SITUACAO[group.situacao]!.selo}</span>
                </div>
                <p style={{ marginTop: 6, fontSize: 12.8, lineHeight: 1.55, color: "var(--text-secondary)" }}>
                  {SEM_APONTAMENTOS_POR_SITUACAO[group.situacao]!.texto}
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
                {(() => {
                  const renderItem = (apontamento: Apontamento) => {
                    const variant = severityVariant(apontamento.gravidade);
                    const leitura = leituraDe(apontamento);
                    const status = leitura === "CONFIRMADO" ? "Registrado" : ROTULO_LEITURA[leitura];
                    const imgRep = vistoria.analiseIa?.imagens?.find((i) => i.imagemId === apontamento.representante.imagemId);
                    const achadoRep = imgRep?.achados?.find((a) => a.indice === apontamento.representante.indiceAchado);
                    const descricao = achadoRep?.descricao || apontamento.titulo;
                    const referencia = apontamento.referenciaComplemento ?? null;
                    const achadoOrigem = referencia
                      ? vistoria.analiseIa?.imagens?.find((i) => i.imagemId === referencia.imagemId)
                        ?.achados?.find((a) => a.indice === referencia.indiceAchado)
                      : undefined;
                    const ponto: PontoComplementavel | null = referencia
                      ? { origem: referencia, titulo: apontamento.titulo, localizacao: achadoOrigem?.localizacao?.trim() || null, area: achadoOrigem?.areaMarcada ?? null }
                      : null;
                    return (
                      <div key={apontamento.id} className="card checklist-item">
                        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
                          <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 4 }}>
                            <span className={`report-finding__gravidade gravidade--${variant === "bad" ? "atencao" : variant === "warn" ? "checar" : "leve"}`}>
                              {SEVERITY_LABEL[variant]}
                            </span>
                            <span style={{ fontSize: 14, fontWeight: 700, letterSpacing: "-0.01em" }}>{apontamento.titulo}</span>
                          </span>
                          {/* Estado (respondido ou não) em selo próprio; a cor de gravidade fica só na etiqueta acima. */}
                          <span className={leitura === "NAO_AVALIADO" ? "badge badge--warn" : apontamento.respondido ? "badge badge--ok" : "badge badge--neutral"}>{status}</span>
                        </div>
                        <p style={{ marginTop: 6, fontSize: 12.8, lineHeight: 1.55, color: "var(--text-secondary)" }}>{descricao}</p>
                        {vistoria.status === "REVISAO_PENDENTE" ? (
                          <div className="checklist-item__acoes">
                            <Link
                              className={`checklist-item__rever${apontamento.respondido ? " is-secundaria" : ""}`}
                              href={`/imovel/${vistoriaId}/verificacao?apontamento=${encodeURIComponent(apontamento.id)}`}
                              aria-label={`${apontamento.respondido ? "Rever resposta" : "Responder"}: ${apontamento.titulo}`}
                            >
                              {apontamento.respondido ? "Rever resposta" : "Responder"}
                            </Link>
                            {capacidadeComplemento && ponto && apontamento.ambienteId != null ? (
                              <EsclarecerPorFoto
                                vistoriaId={vistoriaId}
                                versao={vistoria.version}
                                ambienteId={apontamento.ambienteId}
                                ponto={ponto}
                                retorno="CHECKLIST"
                              />
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    );
                  };
                  if (!capacidadeComplemento) return group.apontamentos.map(renderItem);
                  // Com o esclarecimento por foto disponível, o que já foi respondido fica separado do que ainda precisa de atenção.
                  const registrados = group.apontamentos.filter((a) => a.respondido);
                  const aEsclarecer = group.apontamentos.filter((a) => !a.respondido);
                  return (
                    <>
                      {aEsclarecer.length ? (
                        <div role="group" aria-label="Pontos a esclarecer" className="checklist-group__secao">
                          <p className="checklist-group__subtitulo">Pontos a esclarecer</p>
                          {aEsclarecer.map(renderItem)}
                        </div>
                      ) : null}
                      {registrados.length ? (
                        <div role="group" aria-label="Itens registrados" className="checklist-group__secao">
                          <p className="checklist-group__subtitulo">Itens registrados</p>
                          {registrados.map(renderItem)}
                        </div>
                      ) : null}
                    </>
                  );
                })()}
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

      {revisandoFinal ? (
        <RevisaoFinalDialog
          resumo={resumoFinal}
          finalizando={formalizing}
          onCancelar={() => setRevisandoFinal(false)}
          onConfirmar={() => { void formalizar(); }}
        />
      ) : null}

      {!tudoConferido ? (
        <div className="screen__footer">
          <button className="button button--primary" onClick={avancar}>Continuar verificação guiada</button>
        </div>
      ) : null}
    </main>
  );
}
