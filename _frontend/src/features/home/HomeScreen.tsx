"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Plus } from "lucide-react";

import { AsyncState } from "@/components/ui/async-state";
import { BrandMark } from "@/components/brand/BrandMark";
import { TabBar } from "@/components/nav/TabBar";
import { ApiError } from "@/lib/api";
import { getSession, primeiroNome } from "@/lib/auth";
import { formatarDataVistoria } from "@/lib/date-time";
import { listarMinhasVistorias } from "@/features/vistoria/vistoria-service";
import { resumoVerificacao } from "@/features/vistoria/apontamentos";
import type { VistoriaResponse } from "@/features/vistoria/types";

function progressoDe(vistoria: VistoriaResponse): { linha: string; rota: string } {
  const fotografados = new Set(vistoria.imagens.filter((img) => img.categoria === "VISAO_GERAL").map((img) => img.ambienteId)).size;
  switch (vistoria.status) {
    case "EM_RASCUNHO":
      return { linha: `${fotografados} de ${vistoria.ambientes.length} ambientes fotografados`, rota: `/imovel/${vistoria.id}/ambientes` };
    case "AGUARDANDO_IA":
      return { linha: "Aguardando a análise da IA", rota: `/imovel/${vistoria.id}/gerando` };
    case "FALHA_IA":
      return { linha: "A análise falhou — tente novamente", rota: `/imovel/${vistoria.id}/ambientes` };
    case "REVISAO_PENDENTE": {
      const { total, respondidos } = resumoVerificacao(vistoria);
      return respondidos >= total
        ? { linha: "Apontamentos conferidos", rota: `/imovel/${vistoria.id}/checklist` }
        : { linha: `${respondidos} de ${total} apontamentos conferidos`, rota: `/imovel/${vistoria.id}/verificacao` };
    }
    case "RELATORIO_DISPONIVEL":
      return { linha: "Relatório pronto", rota: `/imovel/${vistoria.id}/relatorio` };
  }
}

function percentualReal(vistoria: VistoriaResponse): number {
  const fotosGerais = new Set(vistoria.imagens.filter((img) => img.categoria === "VISAO_GERAL").map((img) => img.ambienteId)).size;
  const percentualFotos = vistoria.ambientes.length ? fotosGerais / vistoria.ambientes.length : 0;
  if (vistoria.status === "EM_RASCUNHO") return Math.round(percentualFotos * 25);
  const analisadas = vistoria.imagens.filter((img) => img.statusAnalise === "CONCLUIDA").length;
  const percentualAnalise = vistoria.imagens.length ? analisadas / vistoria.imagens.length : 0;
  if (vistoria.status === "AGUARDANDO_IA" || vistoria.status === "FALHA_IA") return Math.round(25 + percentualAnalise * 25);
  if (vistoria.status === "REVISAO_PENDENTE") {
    const { total, respondidos } = resumoVerificacao(vistoria);
    return Math.round(50 + (total ? Math.min(respondidos / total, 1) : 1) * 25);
  }
  return 100;
}

export function HomeScreen() {
  const router = useRouter();
  const session = getSession();
  const nome = primeiroNome(session) ?? "você";
  const [vistorias, setVistorias] = useState<VistoriaResponse[] | null>(null);
  const [view, setView] = useState<"ativas" | "concluidas">("ativas");
  const [erro, setErro] = useState("");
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
    listarMinhasVistorias({ size: 10 })
      .then((pagina) => {
        if (!active) return;
        setVistorias(pagina.content);
        if (pagina.content.length && pagina.content.every((item) => item.status === "RELATORIO_DISPONIVEL")) setView("concluidas");
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setErro(reason instanceof ApiError ? reason.problem.detail : "Não foi possível carregar suas vistorias.");
      });
    return () => { active = false; };
  }, []);

  const ativas = vistorias?.filter((v) => v.status !== "RELATORIO_DISPONIVEL") ?? [];
  const concluidas = vistorias?.filter((v) => v.status === "RELATORIO_DISPONIVEL") ?? [];
  const subtitle = !vistorias ? "Preparando seu início…"
    : ativas.length ? `${ativas.length} ${ativas.length === 1 ? "vistoria em andamento" : "vistorias em andamento"}.`
      : concluidas.length ? "Seus relatórios estão prontos." : "Vamos começar sua primeira vistoria?";

  const header = (
    <header className="home-header">
      <div className="home-header__top">
        <BrandMark size="sm" withName={false} />
        <span className="home-header__avatar" aria-label={`Perfil de ${session?.nome ?? "usuário"}`}>
          {nome.charAt(0).toUpperCase()}
        </span>
      </div>
      <div className="home-header__greeting">
        <h1>Oi, {nome}</h1>
        <p>{subtitle}</p>
      </div>
    </header>
  );

  if (erro) return <main className="screen home-screen">{header}<AsyncState role="alert" title="Não foi possível carregar" description={erro} /><TabBar active="/" /></main>;
  if (!vistorias) return <main className="screen home-screen">{header}<AsyncState title="Carregando" description="Buscando suas vistorias…" /><TabBar active="/" /></main>;

  if (!ativas.length && !concluidas.length) {
    return (
      <main className="screen home-screen">
        {header}
        <div className="screen__body home-screen__body home-screen__body--empty">
          <section className="home-empty-card">
            <div className="home-empty-card__orb" aria-hidden="true"><span /></div>
            <h2>Nenhuma vistoria ainda</h2>
            <p>Cadastre o imóvel e eu monto o roteiro de fotos de cada ambiente.</p>
            <button className="button button--primary home-new-button" onClick={() => router.push("/imovel/novo")}>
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
        <button className="button button--primary home-new-button" onClick={() => router.push("/imovel/novo")}>
          <Plus size={20} strokeWidth={2.8} aria-hidden="true" /> Nova vistoria
        </button>
        <div className="home-filters" role="group" aria-label="Filtrar vistorias">
          <button type="button" className={view === "ativas" ? "is-active" : ""} aria-pressed={view === "ativas"} onClick={() => setView("ativas")}>Ativas {ativas.length}</button>
          <button type="button" className={view === "concluidas" ? "is-active" : ""} aria-pressed={view === "concluidas"} onClick={() => setView("concluidas")}>Concluídas {concluidas.length}</button>
        </div>
        {view === "ativas" ? (
          ativas.length ? <div className="home-inspections">
            {ativas.map((vistoria, index) => {
              const progresso = progressoDe(vistoria);
              const pct = percentualReal(vistoria);
              return (
                <button key={vistoria.id} type="button" className={`home-inspection-card${index === 0 ? " is-featured" : ""}`} onClick={() => router.push(progresso.rota)}>
                  <span className="home-inspection-card__percent">{pct}%</span>
                  <span className="home-inspection-card__details">
                    <strong>{vistoria.endereco}</strong>
                    <small>{session?.nome ? `${session.nome} · ` : ""}{progresso.linha}</small>
                    <span className="progress-bar"><span className="progress-bar__fill" style={{ width: `${pct}%` }} /></span>
                  </span>
                </button>
              );
            })}
          </div> : <p className="home-list-empty">Nenhuma vistoria em andamento.</p>
        ) : (
          concluidas.length ? <div className="home-inspections">
            {concluidas.map((vistoria) => (
              <button key={vistoria.id} type="button" className="home-inspection-card home-inspection-card--report" onClick={() => router.push(`/imovel/${vistoria.id}/relatorio`)}>
                <span className="home-inspection-card__report-icon"><FileText size={22} aria-hidden="true" /></span>
                <span className="home-inspection-card__details">
                  <strong>{vistoria.endereco}</strong>
                  <small>{vistoria.dataConclusao ? `Formalizado em ${formatarDataVistoria(vistoria.dataConclusao)}` : "Relatório formalizado"}</small>
                </span>
              </button>
            ))}
          </div> : <p className="home-list-empty">Nenhum relatório emitido ainda.</p>
        )}
      </div>
      {aviso ? <div className="toast">{aviso}</div> : null}
      <TabBar active="/" />
    </main>
  );
}
