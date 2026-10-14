"use client";

import { useEffect, useRef, useState } from "react";

export interface LacunaRevisao {
  ambienteNome: string;
  motivo: string;
}

export interface ResumoRevisaoFinal {
  ambientesTotal: number;
  ambientesComEvidencia: number;
  lacunas: LacunaRevisao[];
  confirmados: number;
  contestados: number;
  comContexto: number;
  naoAvaliados: number;
}

interface RevisaoFinalDialogProps {
  resumo: ResumoRevisaoFinal;
  finalizando: boolean;
  onConfirmar: () => void;
  onCancelar: () => void;
}

function plural(n: number, singular: string, pluralTexto: string) {
  return `${n} ${n === 1 ? singular : pluralTexto}`;
}

/**
 * Revisão antes da formalização: mostra cobertura e respostas e, quando a
 * vistoria é parcial, exige confirmação explícita. Parcial continua permitido.
 */
export function RevisaoFinalDialog({ resumo, finalizando, onConfirmar, onCancelar }: RevisaoFinalDialogProps) {
  const voltarRef = useRef<HTMLButtonElement>(null);
  const cancelarRef = useRef(onCancelar);
  useEffect(() => { cancelarRef.current = onCancelar; }, [onCancelar]);
  const [ciente, setCiente] = useState(false);
  const parcial = resumo.lacunas.length > 0 || resumo.naoAvaliados > 0;

  useEffect(() => {
    voltarRef.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        cancelarRef.current();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const respostas = [
    plural(resumo.confirmados, "confirmado", "confirmados"),
    plural(resumo.contestados, "contestado", "contestados"),
    plural(resumo.comContexto, "com contexto", "com contexto"),
  ];

  return (
    <div className="final-review" role="dialog" aria-modal="true" aria-labelledby="final-review-title">
      <section className="final-review__panel">
        <h2 id="final-review-title">Revisar antes de finalizar</h2>
        <ul className="final-review__list">
          <li>
            {resumo.ambientesComEvidencia} de {plural(resumo.ambientesTotal, "ambiente", "ambientes")} com evidência suficiente
          </li>
          {resumo.lacunas.map((lacuna) => (
            <li key={lacuna.ambienteNome} className="final-review__lacuna">{lacuna.ambienteNome} {lacuna.motivo}</li>
          ))}
          <li>Respostas: {respostas.join(" · ")}</li>
          {resumo.naoAvaliados > 0 ? (
            <li className="final-review__lacuna">
              {plural(resumo.naoAvaliados, "apontamento não avaliado", "apontamentos não avaliados")}
            </li>
          ) : null}
        </ul>
        <p className="final-review__aviso">Depois de finalizar, o relatório não pode ser alterado.</p>
        {parcial ? (
          <label className="final-review__ciente">
            <input type="checkbox" checked={ciente} onChange={(event) => setCiente(event.target.checked)} />
            Entendo que o relatório ficará parcial e registrará essas lacunas.
          </label>
        ) : null}
        <div className="final-review__actions">
          <button ref={voltarRef} type="button" className="button button--secondary" onClick={onCancelar}>
            Voltar ao checklist
          </button>
          <button
            type="button"
            className="button button--primary"
            disabled={finalizando || (parcial && !ciente)}
            onClick={onConfirmar}
          >
            {finalizando ? "Finalizando..." : parcial ? "Finalizar mesmo assim" : "Finalizar vistoria"}
          </button>
        </div>
      </section>
    </div>
  );
}
