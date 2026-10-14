"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Calendar, FileText, Plus } from "lucide-react";

import { AsyncState } from "@/components/ui/async-state";
import { BrandMark } from "@/components/brand/BrandMark";
import { TabBar } from "@/components/nav/TabBar";
import { ApiError } from "@/lib/api";
import { getSession, primeiroNome } from "@/lib/auth";
import { formatarDataVistoria } from "@/lib/date-time";
import { baixarIcs } from "@/features/vistoria/calendario";
import { listarMinhasVistorias } from "@/features/vistoria/vistoria-service";
import { resumoVerificacao } from "@/features/vistoria/apontamentos";
import { calcularPrazoReclamacao } from "@/features/vistoria/prazos";
import { resumirEvidencias } from "@/features/vistoria/resumo-evidencias";
import { classificarVistorias, formatarCartaoProxima } from "./classificacao";
import type { VistoriaResponse } from "@/features/vistoria/types";

function progressoDe(vistoria: VistoriaResponse): { linha: string; rota: string } {
  const fotografados = new Set(
    vistoria.imagens
      .filter((img) => img.categoria === "VISAO_GERAL")
      .map((img) => img.ambienteId),
  ).size;
  switch (vistoria.status) {
    case "EM_RASCUNHO":
      return {
        linha: `${fotografados} de ${vistoria.ambientes.length} ambientes fotografados`,
        rota: `/imovel/${vistoria.id}/ambientes`,
      };
    case "AGUARDANDO_IA":
      return {
        linha: "Aguardando a análise da IA",
        rota: `/imovel/${vistoria.id}/gerando`,
      };
    case "FALHA_IA":
      return {
        linha: "A análise falhou — tente novamente",
        rota: `/imovel/${vistoria.id}/ambientes`,
      };
    case "REVISAO_PENDENTE": {
      const { total, respondidos } = resumoVerificacao(vistoria);
      // Resposta aos apontamentos não é cobertura do imóvel: ambientes sem
      // foto continuam visíveis e "0 de 0" não vira "conferido".
      const { semFotos } = resumirEvidencias(vistoria);
      const lacuna = semFotos > 0 ? ` · ${semFotos} ${semFotos === 1 ? "ambiente sem fotos" : "ambientes sem fotos"}` : "";
      if (total === 0) {
        return { linha: `Nenhum apontamento para conferir${lacuna}`, rota: `/imovel/${vistoria.id}/checklist` };
      }
      return respondidos >= total
        ? { linha: `Respostas registradas${lacuna}`, rota: `/imovel/${vistoria.id}/checklist` }
        : {
            linha: `${respondidos} de ${total} apontamentos conferidos${lacuna}`,
            rota: `/imovel/${vistoria.id}/verificacao`,
          };
    }
    case "RELATORIO_DISPONIVEL":
      return { linha: "Relatório pronto", rota: `/imovel/${vistoria.id}/relatorio` };
  }
}

function percentualReal(vistoria: VistoriaResponse): number {
  const fotosGerais = new Set(
    vistoria.imagens
      .filter((img) => img.categoria === "VISAO_GERAL")
      .map((img) => img.ambienteId),
  ).size;
  const percentualFotos = vistoria.ambientes.length ? fotosGerais / vistoria.ambientes.length : 0;
  if (vistoria.status === "EM_RASCUNHO") return Math.round(percentualFotos * 25);
  const analisadas = vistoria.imagens.filter((img) => img.statusAnalise === "CONCLUIDA").length;
  const percentualAnalise = vistoria.imagens.length ? analisadas / vistoria.imagens.length : 0;
  if (vistoria.status === "AGUARDANDO_IA" || vistoria.status === "FALHA_IA") {
    return Math.round(25 + percentualAnalise * 25);
  }
  if (vistoria.status === "REVISAO_PENDENTE") {
    const { total, respondidos } = resumoVerificacao(vistoria);
    return Math.round(50 + (total ? Math.min(respondidos / total, 1) : 1) * 25);
  }
  return 100;
}

const TAMANHO_PAGINA_ATIVAS = 50;
const TAMANHO_PAGINA_CONCLUIDAS = 20;

export function HomeScreen() {
  const router = useRouter();
  const session = getSession();
  const nome = primeiroNome(session) ?? "você";

  const [ativas, setAtivas] = useState<VistoriaResponse[] | null>(null);
  const [agendadas, setAgendadas] = useState<VistoriaResponse[] | null>(null);
  const [proxima, setProxima] = useState<VistoriaResponse | null>(null);
  const [agora] = useState(() => new Date());
  const [totalAtivas, setTotalAtivas] = useState(0);
  const [totalAgendadas, setTotalAgendadas] = useState(0);
  const [paginaAtivas, setPaginaAtivas] = useState(0);
  const [temMaisAtivas, setTemMaisAtivas] = useState(false);
  const [carregandoMaisAtivas, setCarregandoMaisAtivas] = useState(false);
  const [erroMaisAtivas, setErroMaisAtivas] = useState("");

  const [concluidas, setConcluidas] = useState<VistoriaResponse[] | null>(null);
  const [totalConcluidas, setTotalConcluidas] = useState(0);
  const [paginaConcluidas, setPaginaConcluidas] = useState(0);
  const [temMaisConcluidas, setTemMaisConcluidas] = useState(false);
  const [carregandoMaisConcluidas, setCarregandoMaisConcluidas] = useState(false);
  const [erroMaisConcluidas, setErroMaisConcluidas] = useState("");

  const [view, setView] = useState<"ativas" | "agendadas" | "concluidas">("ativas");
  const [erro, setErro] = useState("");
  const [tentativa, setTentativa] = useState(0);

  const recarregar = useCallback(() => {
    setErro("");
    setAtivas(null);
    setAgendadas(null);
    setConcluidas(null);
    setTentativa((t) => t + 1);
  }, []);

  const [aviso] = useState<string | null>(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      return params.get("aviso");
    }
    return null;
  });

  useEffect(() => {
    if (aviso && typeof window !== "undefined") {
      window.history.replaceState({}, "", "/");
    }
  }, [aviso]);

  useEffect(() => {
    let active = true;
    Promise.all([
      listarMinhasVistorias({ ativas: true, page: 0, size: TAMANHO_PAGINA_ATIVAS }),
      listarMinhasVistorias({
        status: "RELATORIO_DISPONIVEL",
        page: 0,
        size: TAMANHO_PAGINA_CONCLUIDAS,
      }),
    ])
      .then(([resAtivas, resConcluidas]) => {
        if (!active) return;
        const naoFormalizadas = resAtivas.content.filter(
          (v) => v.status !== "RELATORIO_DISPONIVEL",
        );
        const concluidasValidas = resConcluidas.content.filter(
          (v) => v.status === "RELATORIO_DISPONIVEL",
        );

        const { ativas: listaAtivas, agendadas: listaAgendadas, proxima: vistoriaProxima } =
          classificarVistorias(naoFormalizadas);

        setAtivas(listaAtivas);
        setAgendadas(listaAgendadas);
        setProxima(vistoriaProxima);
        const totalAtivasCalculado = Math.max(
          listaAtivas.length,
          resAtivas.totalElementos - listaAgendadas.length,
        );
        setTotalAtivas(totalAtivasCalculado);
        setTotalAgendadas(listaAgendadas.length);
        setPaginaAtivas(0);
        setTemMaisAtivas(1 < resAtivas.totalPaginas);

        setConcluidas(concluidasValidas);
        setTotalConcluidas(resConcluidas.totalElementos);
        setPaginaConcluidas(0);
        setTemMaisConcluidas(1 < resConcluidas.totalPaginas);

        if (listaAtivas.length === 0 && listaAgendadas.length === 0 && resConcluidas.totalElementos > 0) {
          setView("concluidas");
        }
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setErro(
          reason instanceof ApiError
            ? reason.problem.detail
            : "Não foi possível carregar suas vistorias.",
        );
      });
    return () => {
      active = false;
    };
  }, [tentativa]);

  async function carregarMaisAtivas() {
    const proximaPag = paginaAtivas + 1;
    setCarregandoMaisAtivas(true);
    setErroMaisAtivas("");
    try {
      const res = await listarMinhasVistorias({
        ativas: true,
        page: proximaPag,
        size: TAMANHO_PAGINA_ATIVAS,
      });
      const novos = res.content.filter((v) => v.status !== "RELATORIO_DISPONIVEL");
      const { ativas: novasAtivas, agendadas: novasAgendadas } = classificarVistorias(novos);

      setAtivas((atuais) => {
        const exibidas = new Set((atuais ?? []).map((v) => v.id));
        const adicionadas = novasAtivas.filter((v) => !exibidas.has(v.id));
        const final = [...(atuais ?? []), ...adicionadas];
        setTotalAtivas(final.length);
        return final;
      });

      setAgendadas((atuais) => {
        const exibidas = new Set((atuais ?? []).map((v) => v.id));
        const adicionadas = novasAgendadas.filter((v) => !exibidas.has(v.id));
        const final = [...(atuais ?? []), ...adicionadas];
        setTotalAgendadas(final.length);
        return final;
      });

      setPaginaAtivas(proximaPag);
      setTemMaisAtivas(proximaPag + 1 < res.totalPaginas);
    } catch (reason: unknown) {
      setErroMaisAtivas(
        reason instanceof ApiError
          ? reason.problem.detail
          : "Não foi possível carregar mais vistorias.",
      );
    } finally {
      setCarregandoMaisAtivas(false);
    }
  }

  async function carregarMaisConcluidas() {
    const proximaPag = paginaConcluidas + 1;
    setCarregandoMaisConcluidas(true);
    setErroMaisConcluidas("");
    try {
      const res = await listarMinhasVistorias({
        status: "RELATORIO_DISPONIVEL",
        page: proximaPag,
        size: TAMANHO_PAGINA_CONCLUIDAS,
      });
      setConcluidas((atuais) => {
        const exibidas = new Set((atuais ?? []).map((v) => v.id));
        return [...(atuais ?? []), ...res.content.filter((v) => !exibidas.has(v.id))];
      });
      setPaginaConcluidas(proximaPag);
      setTemMaisConcluidas(proximaPag + 1 < res.totalPaginas);
    } catch (reason: unknown) {
      setErroMaisConcluidas(
        reason instanceof ApiError
          ? reason.problem.detail
          : "Não foi possível carregar mais relatórios.",
      );
    } finally {
      setCarregandoMaisConcluidas(false);
    }
  }

  const totalNaoConcluidas = totalAtivas + totalAgendadas;
  const subtitle =
    ativas === null || concluidas === null
      ? "Preparando seu início…"
      : totalNaoConcluidas > 0
        ? `${totalNaoConcluidas} ${totalNaoConcluidas === 1 ? "vistoria em andamento" : "vistorias em andamento"}.`
        : totalConcluidas > 0
          ? "Seus relatórios estão prontos."
          : "Vamos começar sua primeira vistoria?";

  const header = (
    <header className="home-header">
      <div className="home-header__top">
        <BrandMark size="sm" withName={false} />
        <Link href="/perfil" className="home-header__avatar" aria-label="Abrir perfil">
          {nome.charAt(0).toUpperCase()}
        </Link>
      </div>
      <div className="home-header__greeting">
        <h1>Oi, {nome}</h1>
        <p>{subtitle}</p>
      </div>
    </header>
  );

  if (erro) {
    return (
      <main className="screen home-screen">
        {header}
        <AsyncState
          role="alert"
          title="Não foi possível carregar"
          description={erro}
          action={
            <button
              type="button"
              className="button button--primary"
              onClick={recarregar}
            >
              Tentar novamente
            </button>
          }
        />
        <TabBar active="/" />
      </main>
    );
  }
  if (!ativas || !agendadas || !concluidas) {
    return (
      <main className="screen home-screen">
        {header}
        <AsyncState title="Carregando" description="Buscando suas vistorias…" />
        <TabBar active="/" />
      </main>
    );
  }

  if (totalAtivas === 0 && totalAgendadas === 0 && totalConcluidas === 0) {
    return (
      <main className="screen home-screen">
        {header}
        <div className="screen__body home-screen__body home-screen__body--empty">
          <section className="home-empty-card">
            <div className="home-empty-card__orb" aria-hidden="true">
              <span />
            </div>
            <h2>Nenhuma vistoria ainda</h2>
            <p>Cadastre o imóvel e eu monto o roteiro de fotos de cada ambiente.</p>
            <button
              className="button button--primary home-new-button"
              onClick={() => router.push("/imovel/novo")}
            >
              <Plus size={20} strokeWidth={2.8} aria-hidden="true" /> Nova vistoria
            </button>
          </section>
        </div>
        <TabBar active="/" />
      </main>
    );
  }

  return (
    <main className="screen home-screen">
      {header}
      <div className="screen__body home-screen__body">
        <button
          className="button button--primary home-new-button"
          onClick={() => router.push("/imovel/novo")}
        >
          <Plus size={20} strokeWidth={2.8} aria-hidden="true" /> Nova vistoria
        </button>

        <div className="home-filters" role="group" aria-label="Filtrar vistorias">
          <button
            type="button"
            className={view === "ativas" ? "is-active" : ""}
            aria-pressed={view === "ativas"}
            onClick={() => setView("ativas")}
          >
            Ativas {totalAtivas}
          </button>
          <button
            type="button"
            className={view === "agendadas" ? "is-active" : ""}
            aria-pressed={view === "agendadas"}
            onClick={() => setView("agendadas")}
          >
            Agendadas {totalAgendadas}
          </button>
          <button
            type="button"
            className={view === "concluidas" ? "is-active" : ""}
            aria-pressed={view === "concluidas"}
            onClick={() => setView("concluidas")}
          >
            Concluídas {totalConcluidas}
          </button>
        </div>

        {view === "ativas" ? (
          <>
            {ativas.length ? (
              <div className="home-inspections">
                {ativas.map((vistoria, index) => {
                  const progresso = progressoDe(vistoria);
                  const pct = percentualReal(vistoria);
                  const detalheLinha =
                    vistoria.status === "EM_RASCUNHO"
                      ? (() => {
                          const fotografados = new Set(
                            vistoria.imagens
                              .filter((img) => img.categoria === "VISAO_GERAL")
                              .map((img) => img.ambienteId),
                          );
                          const proximoItem = vistoria.ambientes.find(
                            (amb) => !fotografados.has(amb.id),
                          );
                          return proximoItem ? `próximo: ${proximoItem.nome}` : progresso.linha;
                        })()
                      : progresso.linha;
                  return (
                    <button
                      key={vistoria.id}
                      type="button"
                      className={`home-inspection-card${index === 0 ? " is-featured" : ""}`}
                      onClick={() => router.push(progresso.rota)}
                    >
                      <span className="home-inspection-card__percent">{pct}%</span>
                      <span className="home-inspection-card__details">
                        <strong>{vistoria.endereco}</strong>
                        <small>{detalheLinha}</small>
                        <span className="progress-bar">
                          <span className="progress-bar__fill" style={{ width: `${pct}%` }} />
                        </span>
                      </span>
                    </button>
                  );
                })}
                {erroMaisAtivas ? <div className="form-alert" role="alert">{erroMaisAtivas}</div> : null}
                {temMaisAtivas ? (
                  <button
                    type="button"
                    className="button button--secondary"
                    onClick={carregarMaisAtivas}
                    disabled={carregandoMaisAtivas}
                  >
                    {carregandoMaisAtivas ? "Carregando…" : "Carregar mais"}
                  </button>
                ) : null}
              </div>
            ) : (
              <p className="home-list-empty">Nenhuma vistoria em andamento.</p>
            )}

            {proxima && proxima.dataVistoria ? (
              <section className="home-next-section" style={{ marginTop: 24 }}>
                <h2>Próxima agendada</h2>
                {(() => {
                  const info = formatarCartaoProxima(proxima.dataVistoria);
                  return (
                    <div className="home-next-card-wrapper">
                      <button
                        type="button"
                        className="home-inspection-card home-inspection-card--next"
                        onClick={() => router.push(`/imovel/${proxima.id}/ambientes`)}
                      >
                        <div className="home-inspection-card__date-badge">
                          <span className="home-inspection-card__date-day">{info.dia}</span>
                          <span className="home-inspection-card__date-month">{info.mes}</span>
                        </div>
                        <span className="home-inspection-card__details">
                          <strong>{proxima.endereco}</strong>
                          <small>{info.linha}</small>
                        </span>
                      </button>
                      <button
                        type="button"
                        className="button button--secondary"
                        style={{
                          marginTop: 8,
                          width: "100%",
                          fontSize: 13,
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 6,
                        }}
                        onClick={() => {
                          baixarIcs({
                            id: proxima.id,
                            endereco: proxima.endereco,
                            inicio: proxima.dataVistoria!,
                          });
                        }}
                        aria-label="Adicionar ao calendário"
                      >
                        <Calendar size={15} aria-hidden="true" />
                        Adicionar ao calendário
                      </button>
                    </div>
                  );
                })()}
              </section>
            ) : null}
          </>
        ) : view === "agendadas" ? (
          agendadas.length ? (
            <div className="home-inspections">
              {agendadas.map((vistoria) => {
                const info = vistoria.dataVistoria
                  ? formatarCartaoProxima(vistoria.dataVistoria)
                  : null;
                return (
                  <button
                    key={vistoria.id}
                    type="button"
                    className="home-inspection-card home-inspection-card--next"
                    onClick={() => router.push(`/imovel/${vistoria.id}/ambientes`)}
                  >
                    {info ? (
                      <div className="home-inspection-card__date-badge">
                        <span className="home-inspection-card__date-day">{info.dia}</span>
                        <span className="home-inspection-card__date-month">{info.mes}</span>
                      </div>
                    ) : (
                      <span className="home-inspection-card__percent">0%</span>
                    )}
                    <span className="home-inspection-card__details">
                      <strong>{vistoria.endereco}</strong>
                      <small>{info ? info.linha : "Entrega das chaves agendada"}</small>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="home-list-empty">Nenhuma vistoria agendada.</p>
          )
        ) : concluidas.length ? (
          <div className="home-inspections">
            {concluidas.map((vistoria) => (
              <button
                key={vistoria.id}
                type="button"
                className="home-inspection-card home-inspection-card--report"
                onClick={() => router.push(`/imovel/${vistoria.id}/relatorio`)}
              >
                <span className="home-inspection-card__report-icon">
                  <FileText size={22} aria-hidden="true" />
                </span>
                <span className="home-inspection-card__details">
                  <strong>{vistoria.endereco}</strong>
                  <small>
                    {vistoria.dataConclusao
                      ? `Formalizado em ${formatarDataVistoria(vistoria.dataConclusao)}`
                      : "Relatório formalizado"}
                  </small>
                  {(() => {
                    const prazo = calcularPrazoReclamacao(vistoria, agora);
                    return prazo ? (
                      <small style={{ color: prazo.expirado ? "var(--text-secondary)" : "var(--primary)" }}>
                        {prazo.mensagemHome}
                      </small>
                    ) : null;
                  })()}
                </span>
              </button>
            ))}
            {erroMaisConcluidas ? (
              <div className="form-alert" role="alert">{erroMaisConcluidas}</div>
            ) : null}
            {temMaisConcluidas ? (
              <button
                type="button"
                className="button button--secondary"
                onClick={carregarMaisConcluidas}
                disabled={carregandoMaisConcluidas}
              >
                {carregandoMaisConcluidas ? "Carregando…" : "Carregar mais"}
              </button>
            ) : null}
          </div>
        ) : (
          <p className="home-list-empty">Nenhum relatório emitido ainda.</p>
        )}
      </div>
      {aviso ? <div className="toast">{aviso}</div> : null}
      <TabBar active="/" />
    </main>
  );
}
