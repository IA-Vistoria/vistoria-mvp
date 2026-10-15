"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Calendar, CalendarClock, Camera, ChevronRight, FileText, Plus } from "lucide-react";
import type { CSSProperties } from "react";

import { AsyncState } from "@/components/ui/async-state";
import { BrandMark } from "@/components/brand/BrandMark";
import { TabBar } from "@/components/nav/TabBar";
import { ApiError } from "@/lib/api";
import { getSession, primeiroNome } from "@/lib/auth";
import { formatarDataVistoria } from "@/lib/date-time";
import { baixarIcs } from "@/features/vistoria/calendario";
import { listarMinhasVistorias } from "@/features/vistoria/vistoria-service";
import { listarApontamentos, resumoVerificacao } from "@/features/vistoria/apontamentos";
import { EtiquetasGravidade } from "@/features/vistoria/EtiquetasGravidade";
import { contarPorGravidade } from "@/features/vistoria/resumo-gravidade";
import { resumirEvidencias } from "@/features/vistoria/resumo-evidencias";
import { resumirProgressoJornada } from "@/features/vistoria/progresso-jornada";
import { formatarCartaoProxima } from "./classificacao";
import { resumoDaHome } from "./resumo-home";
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
      // O anel já mostra "respondidos/total"; a linha diz a próxima ação.
      const faltam = total - respondidos;
      const acao = respondidos === 0
        ? `Conferir ${total} ${total === 1 ? "apontamento" : "apontamentos"}`
        : `${faltam === 1 ? "Falta 1 apontamento" : `Faltam ${faltam} apontamentos`}`;
      return respondidos >= total
        ? { linha: `Respostas registradas${lacuna}`, rota: `/imovel/${vistoria.id}/checklist` }
        : { linha: `${acao}${lacuna}`, rota: `/imovel/${vistoria.id}/verificacao` };
    }
    case "RELATORIO_DISPONIVEL":
      return { linha: "Relatório pronto", rota: `/imovel/${vistoria.id}/relatorio` };
  }
}

/**
 * Selo do cartão: contagens da etapa atual, nunca um percentual "geral" (que misturava etapas de pesos
 * diferentes). Cada selo diz o que está sendo contado.
 */
function seloDaEtapa(vistoria: VistoriaResponse): { principal: string; legenda: string; fracao: number } {
  const progresso = resumirProgressoJornada(vistoria);
  const fracao = (feito: number, total: number) => (total > 0 ? Math.round((feito / total) * 100) : 0);
  switch (progresso.etapa) {
    case "FOTOGRAFAR":
      return {
        principal: `${progresso.ambientesComFoto}/${progresso.ambientesTotal}`,
        legenda: "com foto",
        fracao: fracao(progresso.ambientesComFoto, progresso.ambientesTotal),
      };
    case "ANALISAR":
      return { principal: "IA", legenda: "analisando", fracao: 0 };
    case "VERIFICAR":
      return progresso.pontosParaConferir === 0
        ? { principal: "—", legenda: "sem pontos", fracao: 0 }
        : {
            principal: `${progresso.respostasRegistradas}/${progresso.pontosParaConferir}`,
            legenda: "respostas",
            fracao: fracao(progresso.respostasRegistradas, progresso.pontosParaConferir),
          };
    default:
      return { principal: "PDF", legenda: "pronto", fracao: 100 };
  }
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
    // Cada grupo vem filtrado, ordenado e contado pelo servidor: totais e próxima
    // agendada não dependem de quais itens couberam na primeira página.
    Promise.all([
      listarMinhasVistorias({ grupo: "ANDAMENTO", page: 0, size: TAMANHO_PAGINA_ATIVAS }),
      listarMinhasVistorias({ grupo: "AGENDADA", page: 0, size: TAMANHO_PAGINA_ATIVAS }),
      listarMinhasVistorias({
        status: "RELATORIO_DISPONIVEL",
        page: 0,
        size: TAMANHO_PAGINA_CONCLUIDAS,
      }),
    ])
      .then(([resAtivas, resAgendadas, resConcluidas]) => {
        if (!active) return;
        const concluidasValidas = resConcluidas.content.filter(
          (v) => v.status === "RELATORIO_DISPONIVEL",
        );
        const listaAtivas = resAtivas.content;
        const listaAgendadas = resAgendadas.content;

        setAtivas(listaAtivas);
        setAgendadas(listaAgendadas);
        setProxima(listaAgendadas[0] ?? null);
        setTotalAtivas(resAtivas.totalElementos);
        setTotalAgendadas(resAgendadas.totalElementos);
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
        grupo: "ANDAMENTO",
        page: proximaPag,
        size: TAMANHO_PAGINA_ATIVAS,
      });

      setAtivas((atuais) => {
        const exibidas = new Set((atuais ?? []).map((v) => v.id));
        return [...(atuais ?? []), ...res.content.filter((v) => !exibidas.has(v.id))];
      });
      setTotalAtivas(res.totalElementos);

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

  const subtitle =
    ativas === null || concluidas === null
      ? "Preparando seu início…"
      : resumoDaHome({
          ativas: totalAtivas,
          agendadas: totalAgendadas,
          concluidas: totalConcluidas,
          // Só com a lista inteira em mãos: com páginas pendentes a soma seria parcial e enganosa.
          pontosParaConferir: temMaisAtivas
            ? 0
            : ativas
                .filter((v) => v.status === "REVISAO_PENDENTE")
                .reduce((soma, v) => {
                  const { total, respondidos } = resumoVerificacao(v);
                  return soma + (total - respondidos);
                }, 0),
        });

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

        <div className="home-filters home-metrics" role="group" aria-label="Filtrar vistorias">
          {([
            { chave: "ativas", rotulo: "Ativas", total: totalAtivas, Icone: Camera },
            { chave: "agendadas", rotulo: "Agendadas", total: totalAgendadas, Icone: CalendarClock },
            { chave: "concluidas", rotulo: "Concluídas", total: totalConcluidas, Icone: FileText },
          ] as const).map(({ chave, rotulo, total, Icone }) => (
            <button
              key={chave}
              type="button"
              className={`home-metric home-metric--${chave}${view === chave ? " is-active" : ""}`}
              aria-pressed={view === chave}
              onClick={() => setView(chave)}
            >
              <span className="home-metric__icone" aria-hidden="true">
                <Icone size={17} strokeWidth={2.3} />
              </span>
              <span className="home-metric__rotulo">{rotulo}</span>{" "}
              <strong className="home-metric__numero">{total}</strong>
            </button>
          ))}
        </div>

        {view === "ativas" ? (
          <>
            {ativas.length ? (
              <div className="home-inspections">
                {ativas.map((vistoria, index) => {
                  const progresso = progressoDe(vistoria);
                  const selo = seloDaEtapa(vistoria);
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
                          return proximoItem ? `Próximo: ${proximoItem.nome}` : progresso.linha;
                        })()
                      : progresso.linha;
                  return (
                    <button
                      key={vistoria.id}
                      type="button"
                      className={`home-inspection-card${index === 0 ? " is-featured" : ""}`}
                      onClick={() => router.push(progresso.rota)}
                    >
                      <span
                        className="home-inspection-card__percent"
                        style={{ "--progresso": `${selo.fracao}%` } as CSSProperties}
                      >
                        <span>{selo.principal}</span>
                        <small>{selo.legenda}</small>
                      </span>
                      <span className="home-inspection-card__details">
                        <strong>{vistoria.endereco}</strong>
                        <small>{detalheLinha}</small>
                        {vistoria.status === "REVISAO_PENDENTE" ? (
                          <EtiquetasGravidade contagem={contarPorGravidade(listarApontamentos(vistoria))} />
                        ) : null}
                      </span>
                      <ChevronRight className="home-inspection-card__seta" size={20} aria-hidden="true" />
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
                  <EtiquetasGravidade contagem={contarPorGravidade(listarApontamentos(vistoria))} />
                </span>
                <ChevronRight className="home-inspection-card__seta" size={20} aria-hidden="true" />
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
