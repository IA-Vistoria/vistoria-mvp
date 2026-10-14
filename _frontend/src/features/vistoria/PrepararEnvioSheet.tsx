"use client";

import { useEffect, useRef, useState } from "react";

import { copiarTexto, type OperacaoExportacao } from "./report-export";

export interface ResultadoAcao {
  tipo: "ok" | "cancelado" | "erro";
  mensagem: string;
}

interface PrepararEnvioSheetProps {
  mensagemInicial: string;
  operacao: OperacaoExportacao;
  podeCompartilhar: boolean;
  onBaixar: () => Promise<ResultadoAcao>;
  onCompartilhar: (texto: string) => Promise<ResultadoAcao>;
  onClose: () => void;
}

const RESULTADO_COPIA = {
  copiado: "Mensagem copiada.",
  indisponivel: "Não foi possível copiar automaticamente. Selecione o texto e copie manualmente.",
  negado: "O navegador não permitiu copiar. Selecione o texto e copie manualmente.",
} as const;

/**
 * Preparo do envio: a pessoa revisa a mensagem e escolhe baixar, copiar ou
 * compartilhar. Cada ação informa só o próprio resultado; o app não envia
 * nem confirma recebimento.
 */
export function PrepararEnvioSheet({
  mensagemInicial, operacao, podeCompartilhar, onBaixar, onCompartilhar, onClose,
}: PrepararEnvioSheetProps) {
  const [texto, setTexto] = useState(mensagemInicial);
  const [status, setStatus] = useState("");
  const campoRef = useRef<HTMLTextAreaElement>(null);
  const fecharRef = useRef(onClose);
  useEffect(() => { fecharRef.current = onClose; }, [onClose]);
  const ocupado = operacao !== "idle";

  useEffect(() => {
    campoRef.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        fecharRef.current();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  async function copiar() {
    setStatus(RESULTADO_COPIA[await copiarTexto(texto)]);
  }

  async function baixar() {
    if (ocupado) return;
    setStatus((await onBaixar()).mensagem);
  }

  async function compartilhar() {
    if (ocupado) return;
    setStatus((await onCompartilhar(texto)).mensagem);
  }

  return (
    <div className="export-sheet" role="dialog" aria-modal="true" aria-labelledby="export-sheet-title">
      <section className="export-sheet__panel">
        <h2 id="export-sheet-title">Preparar envio</h2>
        <p className="export-sheet__aviso">
          Revise a mensagem e escolha como usar o relatório. O app não envia mensagens nem confirma o recebimento.
        </p>
        <label htmlFor="export-sheet-mensagem">Mensagem para a construtora</label>
        <textarea
          id="export-sheet-mensagem"
          ref={campoRef}
          rows={6}
          value={texto}
          onChange={(event) => setTexto(event.target.value)}
        />
        <p className="export-sheet__status" role="status">{status}</p>
        <div className="export-sheet__actions">
          {podeCompartilhar ? (
            <button type="button" className="button button--primary" disabled={ocupado} onClick={() => { void compartilhar(); }}>
              {operacao === "share" ? "Abrindo compartilhamento…" : "Compartilhar PDF e mensagem"}
            </button>
          ) : null}
          <button type="button" className="button button--secondary" disabled={ocupado} onClick={() => { void baixar(); }}>
            {operacao === "download" ? "Gerando PDF…" : "Baixar PDF"}
          </button>
          <button type="button" className="button button--secondary" onClick={() => { void copiar(); }}>
            Copiar mensagem
          </button>
          <button type="button" className="button button--ghost" onClick={onClose}>
            Fechar
          </button>
        </div>
      </section>
    </div>
  );
}
