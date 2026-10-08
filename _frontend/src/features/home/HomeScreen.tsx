"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, FileText, Plus } from "lucide-react";

import { AsyncState } from "@/components/ui/async-state";
import { BrandMark } from "@/components/brand/BrandMark";
import { TabBar } from "@/components/nav/TabBar";
import { ApiError } from "@/lib/api";
import { getSession } from "@/lib/auth";
import { listarMinhasVistorias } from "@/features/vistoria/vistoria-service";
import type { VistoriaResponse, VistoriaStatus } from "@/features/vistoria/types";

const HOWTO = [
  { n: "1", t: "Fotografar", d: "Eu digo o que fotografar em cada ambiente." },
  { n: "2", t: "Detectar", d: "A IA lê as fotos e separa o que merece atenção." },
  { n: "3", t: "Verificar", d: "Conferimos ponto a ponto ainda no imóvel." },
  { n: "4", t: "Formalizar", d: "Relatório em PDF disponível para baixar e compartilhar." },
];

const FASES = ["Fotos", "Análise", "Verificação", "Relatório"];

function faseAtiva(status: VistoriaStatus): number {
  switch (status) {
    case "EM_RASCUNHO":
      return 0;
    case "AGUARDANDO_IA":
    case "FALHA_IA":
      return 1;
    case "REVISAO_PENDENTE":
      return 2;
    case "RELATORIO_DISPONIVEL":
      return 3;
  }
}

function progressoDe(vistoria: VistoriaResponse): { linha: string; rota: string; label: string } {
  const fotografados = new Set(vistoria.imagens.map((img) => img.ambienteId)).size;
  switch (vistoria.status) {
    case "EM_RASCUNHO":
      return {
        linha: `${fotografados} de ${vistoria.ambientes.length} ambientes fotografados`,
        rota: `/imovel/${vistoria.id}/ambientes`,
        label: "Continuar fotos",
      };
    case "AGUARDANDO_IA":
      return { linha: "Aguardando a análise da IA", rota: `/imovel/${vistoria.id}/gerando`, label: "Ver andamento" };
    case "FALHA_IA":
      return {
        linha: "A análise falhou — tente novamente",
        rota: `/imovel/${vistoria.id}/ambientes`,
        label: "Tentar de novo",
      };
    case "REVISAO_PENDENTE":
      return { linha: "Revise os achados da IA", rota: `/imovel/${vistoria.id}/verificacao`, label: "Verificar achados" };
    case "RELATORIO_DISPONIVEL":
      return { linha: "Relatório pronto", rota: `/imovel/${vistoria.id}/relatorio`, label: "Ver relatório" };
  }
}

export function HomeScreen() {
  const router = useRouter();
  const session = getSession();
  const [vistorias, setVistorias] = useState<VistoriaResponse[] | null>(null);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let active = true;
    listarMinhasVistorias({ size: 10 })
      .then((pagina) => {
        if (active) setVistorias(pagina.content);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setErro(reason instanceof ApiError ? reason.problem.detail : "Não foi possível carregar suas vistorias.");
      });
    return () => {
      active = false;
    };
  }, []);

  const header = (
    <header className="home-header">
      <BrandMark size="sm" withName={false} />
      <div className="home-header__greeting">
        <div>Olá, {session?.nome ?? ""}</div>
        <span>Vamos começar sua vistoria?</span>
      </div>
      <span className="home-header__avatar" aria-label={`Perfil de ${session?.nome ?? "usuário"}`}>
        {(session?.nome ?? "V").trim().charAt(0).toUpperCase()}
      </span>
    </header>
  );

  if (erro) {
    return (
      <main className="screen">
        {header}
        <AsyncState role="alert" title="Não foi possível carregar" description={erro} />
        <TabBar active="/" />
      </main>
    );
  }

  if (!vistorias) {
    return (
      <main className="screen">
        {header}
        <AsyncState title="Carregando" description="Buscando suas vistorias…" />
        <TabBar active="/" />
      </main>
    );
  }

  const naoConcluidas = vistorias.filter((v) => v.status !== "RELATORIO_DISPONIVEL");
  const concluidas = vistorias.filter((v) => v.status === "RELATORIO_DISPONIVEL");
  const emAndamento = naoConcluidas[0];
  const outrasEmAndamento = naoConcluidas.slice(1);
  const ultimoRelatorio = concluidas[0];

  if (!emAndamento && !ultimoRelatorio) {
    return (
      <main className="screen">
        {header}
        <div className="screen__body screen--canvas" style={{ padding: "18px 16px", gap: 14 }}>
          <div className="home-empty-card">
            <div className="home-empty-card__orb" aria-hidden="true"><span /></div>
            <h1>Nenhuma vistoria ainda</h1>
            <p>Cadastre o imóvel e eu monto o roteiro de fotos de cada ambiente.</p>
            <button className="button button--primary" onClick={() => router.push("/imovel/novo")}>
              <Plus size={20} strokeWidth={2.8} aria-hidden="true" />
              Nova vistoria
            </button>
            <button className="button button--ghost" onClick={() => router.push("/relatorios")}>
              Ver uma vistoria de exemplo
            </button>
          </div>

          <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--text-secondary)", marginTop: 4 }}>
            Como funciona
          </p>
          {HOWTO.map((item) => (
            <div key={item.n} className="card" style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
              <span
                style={{
                  flex: "0 0 auto",
                  width: 24,
                  height: 24,
                  borderRadius: 8,
                  background: "var(--primary-light)",
                  color: "var(--primary)",
                  fontSize: 12,
                  fontWeight: 800,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {item.n}
              </span>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 700 }}>{item.t}</div>
                <div style={{ marginTop: 3, fontSize: 12.5, lineHeight: 1.5, color: "var(--text-secondary)" }}>
                  {item.d}
                </div>
              </div>
            </div>
          ))}
        </div>

        <TabBar active="/" />
      </main>
    );
  }

  const fase = emAndamento ? faseAtiva(emAndamento.status) : -1;
  const pct = emAndamento ? Math.round(((fase + 1) / FASES.length) * 100) : 0;
  const progresso = emAndamento ? progressoDe(emAndamento) : null;

  return (
    <main className="screen">
      {header}

      <div className="screen__body screen--canvas" style={{ padding: "18px 16px", gap: 14 }}>
        <button className="button button--primary home-new-button" onClick={() => router.push("/imovel/novo")}>
          <Plus size={20} strokeWidth={2.8} aria-hidden="true" />
          Nova vistoria
        </button>
        {emAndamento && progresso ? (
          <div className="card">
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
              <div>
                <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--text-secondary)" }}>
                  Vistoria em andamento
                </p>
                <h2 style={{ marginTop: 6, fontSize: 18, fontWeight: 800, letterSpacing: "-0.02em" }}>{emAndamento.endereco}</h2>
              </div>
              <span className="badge badge--info" style={{ flex: "0 0 auto" }}>{pct}%</span>
            </div>

            <div className="progress-bar" style={{ marginTop: 14 }}>
              <div className="progress-bar__fill" style={{ width: `${pct}%` }} />
            </div>
            <p style={{ marginTop: 10, fontSize: 12.5, color: "var(--text-secondary)" }}>{progresso.linha}</p>

            <div style={{ marginTop: 16, display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6 }}>
              {FASES.map((nome, idx) => (
                <div key={nome} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <div style={{ height: 3, borderRadius: 99, background: idx <= fase ? "var(--primary)" : "var(--border)" }} />
                  <div style={{ fontSize: 10.5, fontWeight: idx <= fase ? 700 : 600, letterSpacing: "-0.01em", color: idx <= fase ? "var(--primary)" : "var(--text-tertiary)" }}>
                    {nome}
                  </div>
                </div>
              ))}
            </div>

            <button
              className="button button--primary"
              style={{ marginTop: 18 }}
              onClick={() => router.push(progresso.rota)}
            >
              {progresso.label}
            </button>
          </div>
        ) : null}

        {outrasEmAndamento.length > 0 ? (
          <>
            <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--text-secondary)", marginTop: 4 }}>
              Outras vistorias em andamento
            </p>
            {outrasEmAndamento.map((vistoria) => {
              const rota = progressoDe(vistoria).rota;
              return (
                <button
                  key={vistoria.id}
                  type="button"
                  className="card"
                  style={{ display: "flex", alignItems: "center", gap: 12, textAlign: "left", width: "100%" }}
                  onClick={() => router.push(rota)}
                >
                  <span
                    style={{ flex: "0 0 auto", width: 34, height: 34, borderRadius: 10, background: "var(--canvas)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 800, color: "var(--text-tertiary)" }}
                  >
                    {faseAtiva(vistoria.status) + 1}/4
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 700 }}>{vistoria.endereco}</div>
                    <div style={{ marginTop: 2, fontSize: 12, color: "var(--text-secondary)" }}>{progressoDe(vistoria).linha}</div>
                  </div>
                  <ChevronRight size={18} color="var(--border-dashed)" aria-hidden="true" />
                </button>
              );
            })}
          </>
        ) : null}

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 2 }}>
          <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--text-secondary)" }}>
            Relatórios emitidos
          </p>
          <button
            type="button"
            style={{ fontSize: 12.5, fontWeight: 600, color: "var(--primary)", background: "none", border: "none", cursor: "pointer", padding: 0 }}
            onClick={() => router.push("/relatorios")}
          >
            Ver todos
          </button>
        </div>

        {ultimoRelatorio ? (
          <button
            type="button"
            className="card"
            style={{ display: "flex", alignItems: "center", gap: 12, textAlign: "left", width: "100%" }}
            onClick={() => router.push(`/imovel/${ultimoRelatorio.id}/relatorio`)}
          >
            <span style={{ flex: "0 0 auto", width: 34, height: 34, borderRadius: 10, background: "var(--primary-light)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 800, color: "var(--primary)" }}>
              <FileText size={17} strokeWidth={2.2} aria-hidden="true" />
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13.5, fontWeight: 700 }}>{ultimoRelatorio.endereco}</div>
              <div style={{ marginTop: 2, fontSize: 12, color: "var(--text-secondary)" }}>
                {ultimoRelatorio.dataConclusao ? `Formalizado em ${new Date(ultimoRelatorio.dataConclusao).toLocaleDateString("pt-BR")}` : "Relatório formalizado"}
              </div>
            </div>
          </button>
        ) : (
          <p style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>Nenhum relatório emitido ainda.</p>
        )}

        <button className="button button--dashed" style={{ marginTop: 4 }} onClick={() => router.push("/imovel/novo")}>
          + Nova vistoria
        </button>
      </div>

      <TabBar active="/" />
    </main>
  );
}
