"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, FileText, Send, Share2 } from "lucide-react";

import { AsyncState } from "@/components/ui/async-state";
import { ApiError } from "@/lib/api";
import { formatarDataHoraVistoria, formatarDataVistoria } from "@/lib/date-time";
import { baixarRelatorioPdf, buscarVistoria, concluirRelatorio, excluirVistoria } from "./vistoria-service";
import { listarApontamentos } from "./apontamentos";
import { calcularPrazoReclamacao } from "./prazos";
import type { Apontamento, VistoriaResponse } from "./types";
import { classificarDecisao, type LeituraDecisao } from "./verification-options";

/** Pedidos de correção: confirmados e com contexto; contestados e não avaliados ficam fora. */
export function contarPedidosDeCorrecao(vistoria: VistoriaResponse): number {
  return listarApontamentos(vistoria).filter((apontamento) => {
    const leitura = leituraDoApontamento(vistoria, apontamento);
    return leitura === "CONFIRMADO" || leitura === "CONTEXTO";
  }).length;
}

function leituraDoApontamento(vistoria: VistoriaResponse, apontamento: Apontamento): LeituraDecisao {
  const { imagemId, indiceAchado } = apontamento.representante;
  const manifestacao = vistoria.manifestacoes.find((m) => m.imagemId === imagemId && m.indiceAchado === indiceAchado);
  return classificarDecisao(manifestacao?.decisao ?? apontamento.decisao, manifestacao?.contexto);
}

const FRASE_LEITURA: Record<LeituraDecisao, string | null> = {
  CONFIRMADO: "Confirmado por você",
  CONTESTADO: "Contestado por você",
  NAO_AVALIADO: "Não avaliado por você",
  CONTEXTO: "Contexto acrescentado por você",
  PENDENTE: null,
};

const SELO_LEITURA: Record<LeituraDecisao, string> = {
  CONFIRMADO: "Registrado",
  CONTESTADO: "Contestado",
  NAO_AVALIADO: "Não avaliado",
  CONTEXTO: "Contexto",
  PENDENTE: "Pendente",
};

export function montarTextoMensagem(vistoria: VistoriaResponse, apontamentosCount: number): string {
  const dataRef = (vistoria as { dataVistoria?: string | null }).dataVistoria || vistoria.dataConclusao || vistoria.dataCriacao;
  const dataFormatada = dataRef ? formatarDataVistoria(dataRef) : "";
  let texto = `Olá! Segue o relatório da vistoria de entrega do imóvel ${vistoria.endereco}, feita em ${dataFormatada}. Peço a correção dos ${apontamentosCount} pontos listados antes da assinatura do termo de recebimento.`;
  if (vistoria.relatorioCodigoVerificacao) {
    texto += ` Código de verificação: ${vistoria.relatorioCodigoVerificacao}.`;
  }
  return texto;
}

interface RelatorioScreenProps {
  vistoriaId: number;
}

export function RelatorioScreen({ vistoriaId }: RelatorioScreenProps) {
  const router = useRouter();
  const urlsCriadasRef = useRef<Set<string>>(new Set());
  const [vistoria, setVistoria] = useState<VistoriaResponse | null>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [baixando, setBaixando] = useState(false);
  const [compartilhando, setCompartilhando] = useState(false);
  const [enviandoAConstrutora, setEnviandoAConstrutora] = useState(false);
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
        if (active) setVistoria(result);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível carregar o relatório.");
      });
    return () => {
      active = false;
    };
  }, [vistoriaId]);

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
        <AsyncState title="Carregando" description="Montando o relatório final…" />
      </main>
    );
  }

  const pronto = vistoria.status === "RELATORIO_DISPONIVEL";
  const apontamentos = listarApontamentos(vistoria);
  const faltamRevisar = apontamentos.filter((a) => !a.respondido).length;
  const podeFormalizar = vistoria.status === "REVISAO_PENDENTE" && faltamRevisar === 0;
  const prazoInfo = calcularPrazoReclamacao(vistoria);

  async function baixarPdf() {
    if (baixando || compartilhando || !pronto) return;
    setBaixando(true);
    try {
      const blob = await baixarRelatorioPdf(vistoriaId);
      const url = URL.createObjectURL(blob);
      urlsCriadasRef.current.add(url);
      const link = document.createElement("a");
      link.href = url;
      link.download = `vistoria-${vistoriaId}.pdf`;
      link.click();
      setTimeout(() => {
        if (urlsCriadasRef.current.has(url)) {
          URL.revokeObjectURL?.(url);
          urlsCriadasRef.current.delete(url);
        }
      }, 60_000);
    } catch (reason: unknown) {
      setToast(reason instanceof ApiError ? reason.problem.detail : "Não foi possível gerar o PDF agora.");
      setTimeout(() => setToast(""), 2200);
    } finally {
      setBaixando(false);
    }
  }

  async function compartilharPdf() {
    if (compartilhando || baixando || !pronto) return;
    setCompartilhando(true);
    try {
      const blob = await baixarRelatorioPdf(vistoriaId);
      const arquivo = new File([blob], `vistoria-${vistoriaId}.pdf`, { type: "application/pdf" });
      await navigator.share({
        files: [arquivo],
        title: "Relatório da vistoria",
      });
    } catch (reason: unknown) {
      if (reason instanceof Error && reason.name === "AbortError") return;
      setToast(reason instanceof ApiError ? reason.problem.detail : "Não foi possível compartilhar o PDF agora.");
      setTimeout(() => setToast(""), 2200);
    } finally {
      setCompartilhando(false);
    }
  }

  async function enviarAConstrutora() {
    if (enviandoAConstrutora || baixando || !pronto || !vistoria) return;
    setEnviandoAConstrutora(true);
    try {
      const blob = await baixarRelatorioPdf(vistoriaId);
      const arquivo = new File([blob], `vistoria-${vistoriaId}.pdf`, { type: "application/pdf" });
      const texto = montarTextoMensagem(vistoria, contarPedidosDeCorrecao(vistoria));

      const podeCompartilhar = typeof navigator !== "undefined" &&
        Boolean(navigator.canShare?.({ files: [arquivo] })) &&
        typeof navigator.share === "function";

      if (podeCompartilhar) {
        await navigator.share({
          files: [arquivo],
          title: "Relatório da vistoria",
          text: texto,
        });
      } else {
        const url = URL.createObjectURL(blob);
        urlsCriadasRef.current.add(url);
        const link = document.createElement("a");
        link.href = url;
        link.download = `vistoria-${vistoriaId}.pdf`;
        link.click();
        setTimeout(() => {
          if (urlsCriadasRef.current.has(url)) {
            URL.revokeObjectURL?.(url);
            urlsCriadasRef.current.delete(url);
          }
        }, 60_000);

        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(texto);
        }
        setToast("PDF baixado e mensagem copiada. Cole no e-mail ou no WhatsApp da construtora.");
        setTimeout(() => setToast(""), 4000);
      }
    } catch (reason: unknown) {
      if (reason instanceof Error && reason.name === "AbortError") return;
      setToast(reason instanceof ApiError ? reason.problem.detail : "Não foi possível enviar o relatório agora.");
      setTimeout(() => setToast(""), 2200);
    } finally {
      setEnviandoAConstrutora(false);
    }
  }

  async function formalizarRelatorio() {
    if (enviando || !podeFormalizar) return;
    setEnviando(true);
    try {
      const atualizado = await concluirRelatorio(vistoriaId);
      setVistoria(atualizado);
      setToast("Relatório formalizado e disponível para baixar.");
    } catch (reason: unknown) {
      setToast(reason instanceof ApiError ? reason.problem.detail : "Não foi possível formalizar o relatório agora.");
    } finally {
      setEnviando(false);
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
        <button className="report-screen__download" type="button" onClick={baixarPdf} disabled={baixando || !pronto} aria-label="Baixar PDF">
          <FileText size={20} aria-hidden="true" />
        </button>
      </header>

      <div className="screen__body screen--canvas report-screen__body">
        <section className="report-hero" aria-label="Resumo do relatório">
          <div className="report-hero__document" aria-hidden="true">
            <FileText size={28} strokeWidth={2.2} />
            <span>PDF</span>
          </div>
          <div>
            <h1>{pronto ? "Relatório pronto" : "Relatório ainda não formalizado"}</h1>
            <p>{vistoria.endereco}</p>
            <span>
              {vistoria.dataVistoria
                ? `Vistoria em ${formatarDataHoraVistoria(vistoria.dataVistoria)}`
                : formatarDataVistoria(vistoria.dataCriacao)}
            </span>
          </div>
        </section>

        <div className="report-stats" aria-label="Resumo da vistoria">
          <div><strong>{vistoria.imagens.length}</strong><span>{vistoria.imagens.length === 1 ? "foto" : "fotos"}</span></div>
          <div><strong>{apontamentos.length}</strong><span>{apontamentos.length === 1 ? "apontamento" : "apontamentos"}</span></div>
          <div><strong>{vistoria.ambientes.length}</strong><span>{vistoria.ambientes.length === 1 ? "ambiente" : "ambientes"}</span></div>
        </div>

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
                const descricao = achadoRep?.descricao || apontamento.titulo;
                const localizacao = achadoRep
                  ? [achadoRep.area, achadoRep.localizacao].filter((text, index, texts) => text && texts.indexOf(text) === index).join(" · ")
                  : apontamento.ambienteNome;
                const revisao = vistoria.manifestacoes.find(
                  (m) => m.imagemId === apontamento.representante.imagemId && m.indiceAchado === apontamento.representante.indiceAchado,
                );
                return (
                  <div key={apontamento.id} className="report-finding">
                    <div className="report-finding__content">
                      <strong>{descricao}</strong>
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
              {suportaCompartilhar ? (
                <button
                  type="button"
                  className="button button--secondary"
                  style={{ width: "auto", padding: "8px 14px", display: "inline-flex", alignItems: "center", gap: 6 }}
                  disabled={compartilhando || baixando || !pronto}
                  onClick={compartilharPdf}
                >
                  <Share2 size={16} strokeWidth={2.2} aria-hidden="true" />
                  {compartilhando ? "Compartilhando..." : "Compartilhar"}
                </button>
              ) : null}
              <button
                type="button"
                className="button button--secondary"
                style={{ width: "auto", padding: "8px 14px" }}
                disabled={compartilhando || baixando || !pronto}
                onClick={baixarPdf}
              >
                {baixando ? "Gerando..." : "Baixar PDF"}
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
            <ul style={{ fontSize: 12.5, color: "var(--text)", paddingLeft: 16, margin: "0 0 10px 0", lineHeight: 1.5 }}>
              <li>
                <strong>Defeitos aparentes (que dá para ver na entrega):</strong> reclame à construtora em até 90 dias da entrega
                {prazoInfo ? ` — até ${prazoInfo.dataLimiteFormatada}` : ""}. (Código de Defesa do Consumidor, art. 26, II e § 1º)
              </li>
              <li style={{ marginTop: 6 }}>
                <strong>Defeitos ocultos:</strong> os 90 dias contam a partir de quando o defeito aparece. (CDC, art. 26, § 3º)
              </li>
              <li style={{ marginTop: 6 }}>
                <strong>Solidez e segurança da construção:</strong> a construtora responde por 5 anos. (Código Civil, art. 618)
              </li>
              <li style={{ marginTop: 6 }}>
                <strong>Garantia de cada sistema (impermeabilização, instalações etc.):</strong> veja o Manual do Proprietário entregue pela construtora.
              </li>
            </ul>
            <p style={{ fontSize: 11, color: "var(--text-secondary)", margin: 0, fontStyle: "italic" }}>
              Informação geral, não é orientação jurídica. Em caso de dúvida, procure um advogado ou o Procon.
            </p>
          </section>
        ) : null}
      </div>

      <div className="screen__footer">
        {pronto ? (
          <>
            <button
              type="button"
              className="button button--primary"
              disabled={enviandoAConstrutora || baixando}
              onClick={enviarAConstrutora}
            >
              <Send size={18} strokeWidth={2.3} aria-hidden="true" />
              {enviandoAConstrutora ? "Preparando envio..." : "Enviar à construtora"}
            </button>
            <button
              type="button"
              className="button button--secondary"
              disabled={enviandoAConstrutora || baixando}
              onClick={baixarPdf}
            >
              {baixando ? "Gerando..." : "Baixar PDF"}
            </button>
          </>
        ) : (
          <button className="button button--primary" disabled={enviando || !podeFormalizar} onClick={formalizarRelatorio}>
            {enviando ? "Formalizando..." : "Formalizar relatório"}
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
        <button
          type="button"
          className="button button--secondary"
          style={{ color: "var(--danger, #dc2626)" }}
          onClick={handleExcluir}
        >
          Excluir vistoria
        </button>
      </div>

      {toast ? <div className="toast">{toast}</div> : null}
    </main>
  );
}
