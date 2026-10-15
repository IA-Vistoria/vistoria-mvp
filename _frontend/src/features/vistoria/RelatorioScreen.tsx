"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, FileText, Send } from "lucide-react";

import { AsyncState } from "@/components/ui/async-state";
import { ApiError } from "@/lib/api";
import { formatarDataHoraVistoria, formatarDataVistoria } from "@/lib/date-time";
import { baixarRelatorioPdf, buscarVistoria, excluirVistoria } from "./vistoria-service";
import { listarApontamentos } from "./apontamentos";
import { AmbienteIcone } from "./AmbienteIcone";
import { EtiquetasGravidade } from "./EtiquetasGravidade";
import { contarPorGravidade, fraseResumoRelatorio } from "./resumo-gravidade";
import { SEVERITY_LABEL, severityVariant } from "./severity";
import { ErroLeitura } from "./ErroLeitura";
import { destinoPorEstado } from "./jornada-vistoria";
import { PrazosGerais } from "./PrazosGerais";
import { PrepararEnvioSheet, type ResultadoAcao } from "./PrepararEnvioSheet";
import { baixarArquivo, datasRelatorio, leituraDoApontamento, montarMensagemEnvio, type OperacaoExportacao } from "./report-export";
import type { VistoriaResponse } from "./types";
import type { LeituraDecisao } from "./verification-options";

const FRASE_LEITURA: Record<LeituraDecisao, string | null> = {
  CONFIRMADO: "Confirmado por você",
  CONTESTADO: "Contestado por você",
  NAO_AVALIADO: "Não avaliado por você",
  CONTEXTO: "Contexto acrescentado por você",
  PENDENTE: null,
};

const CLASSE_GRAVIDADE = { bad: "atencao", warn: "checar", ok: "leve" } as const;

const SELO_LEITURA: Record<LeituraDecisao, string> = {
  CONFIRMADO: "Registrado",
  CONTESTADO: "Contestado",
  NAO_AVALIADO: "Não avaliado",
  CONTEXTO: "Contexto",
  PENDENTE: "Pendente",
};

interface RelatorioScreenProps {
  vistoriaId: number;
}

export function RelatorioScreen({ vistoriaId }: RelatorioScreenProps) {
  const router = useRouter();
  const urlsCriadasRef = useRef<Set<string>>(new Set());
  const [vistoria, setVistoria] = useState<VistoriaResponse | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [tentativa, setTentativa] = useState(0);
  const [toast, setToast] = useState("");
  // Uma exportação por vez: o ref bloqueia cliques no mesmo tique, o estado atualiza a tela.
  const [operacao, setOperacao] = useState<OperacaoExportacao>("idle");
  const operacaoRef = useRef<OperacaoExportacao>("idle");
  const [preparandoEnvio, setPreparandoEnvio] = useState(false);
  const [maisOpcoes, setMaisOpcoes] = useState(false);
  const maisOpcoesRef = useRef<HTMLButtonElement>(null);
  const [suportaCompartilhar] = useState(() => {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function" && typeof navigator.canShare === "function") {
      try {
        const dummy = new File([""], "teste.pdf", { type: "application/pdf" });
        return Boolean(navigator.canShare({ files: [dummy] }));
      } catch {
        return false;
      }
    }
    return false;
  });

  useEffect(() => {
    const urls = urlsCriadasRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL?.(url));
      urls.clear();
    };
  }, []);

  useEffect(() => {
    let active = true;
    buscarVistoria(vistoriaId)
      .then((result) => {
        if (!active) return;
        const destino = destinoPorEstado(vistoriaId, result.status, "relatorio");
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
        <AsyncState title="Carregando" description="Montando o relatório final…" />
      </main>
    );
  }

  const pronto = vistoria.status === "RELATORIO_DISPONIVEL";
  const datas = datasRelatorio(vistoria);
  const apontamentos = listarApontamentos(vistoria);
  const faltamRevisar = apontamentos.filter((a) => !a.respondido).length;
  const podeFormalizar = vistoria.status === "REVISAO_PENDENTE" && faltamRevisar === 0;
  const contagem = contarPorGravidade(apontamentos);
  // Fato verificável quando não há data agendada; não é tratado como data da visita (U03).
  const primeiraFoto = vistoria.imagens
    .map((img) => img.dataUpload)
    .filter((data): data is string => Boolean(data))
    .sort()[0] ?? null;
  const porAmbiente = vistoria.ambientes.map((ambiente) => ({
    ambiente,
    apontamentos: apontamentos.filter((a) => a.ambienteId === ambiente.id).length,
    fotos: vistoria.imagens.filter((img) => img.ambienteId === ambiente.id).length,
  }));

  async function exportar(tipo: Exclude<OperacaoExportacao, "idle">, acao: () => Promise<ResultadoAcao>): Promise<ResultadoAcao | null> {
    if (operacaoRef.current !== "idle" || !pronto) return null;
    operacaoRef.current = tipo;
    setOperacao(tipo);
    try {
      return await acao();
    } finally {
      operacaoRef.current = "idle";
      setOperacao("idle");
    }
  }

  function baixar(): Promise<ResultadoAcao | null> {
    return exportar("download", async () => {
      try {
        baixarArquivo(await baixarRelatorioPdf(vistoriaId), `vistoria-${vistoriaId}.pdf`, urlsCriadasRef.current);
        return { tipo: "ok", mensagem: "Download do PDF iniciado. Confira a pasta de downloads." };
      } catch (reason: unknown) {
        return { tipo: "erro", mensagem: reason instanceof ApiError ? reason.problem.detail : "Não foi possível gerar o PDF agora." };
      }
    });
  }

  function compartilhar(texto: string): Promise<ResultadoAcao | null> {
    return exportar("share", async () => {
      try {
        const blob = await baixarRelatorioPdf(vistoriaId);
        const arquivo = new File([blob], `vistoria-${vistoriaId}.pdf`, { type: "application/pdf" });
        await navigator.share({ files: [arquivo], title: "Relatório da vistoria", text: texto });
        // share() só indica que o app escolhido concluiu; não prova envio nem recebimento.
        return { tipo: "ok", mensagem: "Compartilhamento concluído no app escolhido. Confira nele se a mensagem foi enviada." };
      } catch (reason: unknown) {
        if (reason instanceof Error && reason.name === "AbortError") {
          return { tipo: "cancelado", mensagem: "Compartilhamento cancelado." };
        }
        return { tipo: "erro", mensagem: "Não foi possível abrir o compartilhamento. Baixe o PDF e copie a mensagem." };
      }
    });
  }

  async function baixarPdf() {
    const resultado = await baixar();
    if (resultado?.tipo === "erro") {
      setToast(resultado.mensagem);
      setTimeout(() => setToast(""), 2200);
    }
  }

  async function handleExcluir() {
    const msg = pronto
      ? "Tem certeza que deseja excluir esta vistoria? O relatório em PDF também será apagado. Baixe antes, se precisar."
      : "Tem certeza que deseja excluir esta vistoria? Todas as fotos e dados serão apagados.";
    if (!window.confirm(msg)) return;
    try {
      await excluirVistoria(vistoriaId);
      router.replace("/?aviso=" + encodeURIComponent("Vistoria excluída"));
    } catch (err: unknown) {
      setToast(err instanceof ApiError ? err.problem.detail : "Não foi possível excluir a vistoria.");
    }
  }

  return (
    <main className="screen report-screen">
      <header className="screen__header report-screen__header">
        <button className="back-button" onClick={() => router.push("/")} aria-label="Voltar">
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <span className="report-screen__stage">ETAPA 4 DE 4</span>
        <button className="report-screen__download" type="button" onClick={() => { void baixarPdf(); }} disabled={operacao !== "idle" || !pronto} aria-label="Baixar PDF">
          <FileText size={20} aria-hidden="true" />
        </button>
      </header>

      <div className="screen__body screen--canvas report-screen__body">
        <section className="report-hero" aria-label="Resumo do relatório">
          <h1>{pronto ? "Relatório pronto" : "Relatório ainda não formalizado"}</h1>
          <p>{vistoria.endereco}</p>
          <span>
            {vistoria.dataVistoria
              ? `Vistoria em ${formatarDataHoraVistoria(vistoria.dataVistoria)}`
              : "Data da vistoria não informada"}
          </span>
          {!vistoria.dataVistoria && primeiraFoto ? <span>Fotos registradas em {formatarDataVistoria(primeiraFoto)}</span> : null}
          {datas.formalizacao ? <span>Relatório formalizado em {datas.formalizacao}</span> : null}

          <div className="report-hero__total">
            <strong>{contagem.total}</strong>
            <span>
              <small>Análise da IA</small>
              <span>{contagem.total === 1 ? "apontamento" : "apontamentos"}</span>
            </span>
          </div>
          <p className="report-hero__frase">{fraseResumoRelatorio(apontamentos)}</p>
          {contagem.total > 0 ? (
            <div className="report-hero__barra" aria-hidden="true">
              {contagem.atencao > 0 ? <i className="gravidade--atencao" style={{ flexGrow: contagem.atencao }} /> : null}
              {contagem.checar > 0 ? <i className="gravidade--checar" style={{ flexGrow: contagem.checar }} /> : null}
              {contagem.leve > 0 ? <i className="gravidade--leve" style={{ flexGrow: contagem.leve }} /> : null}
            </div>
          ) : null}
          <EtiquetasGravidade contagem={contagem} className="report-hero__legenda" />

          <div className="report-stats" aria-label="Resumo da vistoria">
            <div><strong>{vistoria.imagens.length}</strong><span>{vistoria.imagens.length === 1 ? "foto" : "fotos"}</span></div>
            <div><strong>{vistoria.ambientes.length}</strong><span>{vistoria.ambientes.length === 1 ? "ambiente" : "ambientes"}</span></div>
          </div>
        </section>

        {porAmbiente.length > 0 ? (
          <section className="report-ambientes" aria-label="Apontamentos por ambiente">
            {porAmbiente.map(({ ambiente, apontamentos: qtd, fotos }) => (
              <div key={ambiente.id} className="report-ambiente">
                <AmbienteIcone nome={ambiente.nome} />
                <span>
                  <strong>{ambiente.nome}</strong>
                  <small>{qtd === 0 ? "Sem apontamentos" : `${qtd} ${qtd === 1 ? "apontamento" : "apontamentos"}`}</small>
                  <small>{`${fotos} ${fotos === 1 ? "foto" : "fotos"}`}</small>
                </span>
              </div>
            ))}
          </section>
        ) : null}

        <section className="report-findings">
          <h2>Apontamentos</h2>
          <div className="report-findings__list">
            {apontamentos.length === 0 ? (
              <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>Nenhum apontamento registrado nesta vistoria.</p>
            ) : (
              apontamentos.map((apontamento) => {
                const leitura = leituraDoApontamento(vistoria, apontamento);
                const frase = FRASE_LEITURA[leitura];
                const imgRep = vistoria.analiseIa?.imagens?.find((i) => i.imagemId === apontamento.representante.imagemId);
                const achadoRep = imgRep?.achados?.find((a) => a.indice === apontamento.representante.indiceAchado);
                const descricao = achadoRep?.descricao || null;
                const localizacao = achadoRep
                  ? [achadoRep.area, achadoRep.localizacao].filter((text, index, texts) => text && texts.indexOf(text) === index).join(" · ")
                  : null;
                const revisao = vistoria.manifestacoes.find(
                  (m) => m.imagemId === apontamento.representante.imagemId && m.indiceAchado === apontamento.representante.indiceAchado,
                );
                return (
                  <div key={apontamento.id} className="report-finding">
                    <div className="report-finding__content">
                      <span className="report-finding__topo">
                        <AmbienteIcone nome={apontamento.ambienteNome} tamanho="sm" />
                        <span className="report-finding__ambiente">{apontamento.ambienteNome}</span>
                        <span className={`report-finding__gravidade gravidade--${CLASSE_GRAVIDADE[severityVariant(apontamento.gravidade)]}`}>
                          {SEVERITY_LABEL[severityVariant(apontamento.gravidade)]}
                        </span>
                      </span>
                      <strong>{apontamento.titulo}</strong>
                      {descricao && descricao !== apontamento.titulo ? <span>{descricao}</span> : null}
                      {localizacao ? <span>{localizacao}</span> : null}
                      {frase ? (
                        <p>
                          {frase}
                          {revisao?.contexto && leitura !== "NAO_AVALIADO" ? <small>{revisao.contexto}</small> : null}
                        </p>
                      ) : null}
                    </div>
                    <span className={`badge ${leitura === "PENDENTE" || leitura === "NAO_AVALIADO" ? "badge--warn" : "badge--ok"}`}>{SELO_LEITURA[leitura]}</span>
                  </div>
                );
              })
            )}
          </div>
        </section>

        <div className="card report-pdf-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, width: "100%" }}>
            <span style={{ flex: "0 0 auto", width: 34, height: 34, borderRadius: 10, background: "var(--primary-light)", color: "var(--primary)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <FileText size={17} strokeWidth={2.2} aria-hidden="true" />
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13.5, fontWeight: 700 }}>Relatório em PDF</div>
              <div style={{ marginTop: 2, fontSize: 12, color: "var(--text-secondary)" }}>
                {pronto ? "Gerado pelo servidor, com as fotos e os apontamentos." : "Disponível após conferir os apontamentos e formalizar."}
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <button
                type="button"
                className="button button--secondary"
                style={{ width: "auto", padding: "8px 14px" }}
                disabled={operacao !== "idle" || !pronto}
                onClick={() => { void baixarPdf(); }}
              >
                {operacao === "download" ? "Gerando..." : "Baixar PDF"}
              </button>
            </div>
          </div>
          {vistoria.relatorioCodigoVerificacao ? (
            <p style={{ fontSize: 12, color: "var(--text-secondary)", fontFamily: "monospace", margin: 0 }}>
              Código de verificação: {vistoria.relatorioCodigoVerificacao}
            </p>
          ) : null}
        </div>

        {pronto ? (
          <section
            className="card report-prazos-card"
            aria-label="Prazos para reclamar"
            style={{ marginTop: 12, padding: 14 }}
          >
            <h3 style={{ fontSize: 14, fontWeight: 700, margin: "0 0 8px 0" }}>Prazos para reclamar</h3>
            <PrazosGerais />
          </section>
        ) : null}
      </div>

      <div className={pronto ? "screen__footer report-footer" : "screen__footer"}>
        {pronto ? (
          <>
            <button
              type="button"
              className="button button--primary"
              disabled={operacao !== "idle"}
              onClick={() => { void baixarPdf(); }}
            >
              {operacao === "download" ? "Gerando..." : "Baixar PDF"}
            </button>
            <button
              type="button"
              className="button button--secondary"
              disabled={operacao !== "idle"}
              onClick={() => setPreparandoEnvio(true)}
            >
              <Send size={18} strokeWidth={2.3} aria-hidden="true" />
              Preparar envio
            </button>
          </>
        ) : (
          <button className="button button--primary" disabled={!podeFormalizar}
            onClick={() => router.push(`/imovel/${vistoriaId}/checklist`)}>
            Revisar antes de finalizar
          </button>
        )}
        {!pronto && faltamRevisar > 0 ? (
          <button className="button button--secondary" onClick={() => router.push(`/imovel/${vistoriaId}/verificacao`)}>
            Conferir {faltamRevisar} {faltamRevisar === 1 ? "apontamento" : "apontamentos"}
          </button>
        ) : null}
        <button className="button button--secondary" onClick={() => router.push("/")}>
          Voltar ao início
        </button>
        <div
          className="report-more"
          onKeyDown={(event) => {
            if (event.key === "Escape" && maisOpcoes) {
              setMaisOpcoes(false);
              maisOpcoesRef.current?.focus();
            }
          }}
        >
          <button
            ref={maisOpcoesRef}
            type="button"
            className="button button--ghost"
            aria-expanded={maisOpcoes}
            aria-controls="report-more-panel"
            onClick={() => setMaisOpcoes((aberto) => !aberto)}
          >
            Mais opções
          </button>
          {maisOpcoes ? (
            <div id="report-more-panel" className="report-more__panel">
              <button
                type="button"
                className="button button--secondary report-more__danger"
                onClick={() => { setMaisOpcoes(false); void handleExcluir(); }}
              >
                Excluir vistoria
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {preparandoEnvio ? (
        <PrepararEnvioSheet
          mensagemInicial={montarMensagemEnvio(vistoria)}
          operacao={operacao}
          podeCompartilhar={suportaCompartilhar}
          onBaixar={async () => (await baixar()) ?? { tipo: "cancelado", mensagem: "Aguarde a operação em andamento." }}
          onCompartilhar={async (texto) => (await compartilhar(texto)) ?? { tipo: "cancelado", mensagem: "Aguarde a operação em andamento." }}
          onClose={() => setPreparandoEnvio(false)}
        />
      ) : null}

      {toast ? <div className="toast">{toast}</div> : null}
    </main>
  );
}
