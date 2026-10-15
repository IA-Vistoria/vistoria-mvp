"use client";

import { useRef, useState } from "react";
import { useDialogFocus } from "./use-dialog-focus";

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
  /** Esclarecimentos por foto cuja comparação não concluiu; ficam como limitação do relatório. */
  inconclusivos?: number;
  /** Pontos em que a pessoa seguiu sem o esclarecimento após falha técnica. */
  dispensados?: number;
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
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(dialogRef, voltarRef, onCancelar);
  const [ciente, setCiente] = useState(false);
  const inconclusivos = resumo.inconclusivos ?? 0;
  const dispensados = resumo.dispensados ?? 0;
  const parcial = resumo.lacunas.length > 0 || resumo.naoAvaliados > 0 || inconclusivos > 0 || dispensados > 0;

  const respostas = [
    plural(resumo.confirmados, "confirmado", "confirmados"),
    plural(resumo.contestados, "contestado", "contestados"),
    plural(resumo.comContexto, "com contexto", "com contexto"),
  ];

  return (
    <div ref={dialogRef} className="final-review" role="dialog" aria-modal="true" aria-labelledby="final-review-title">
      <section className="final-review__panel">
        <h2 id="final-review-title">Revisar antes de finalizar</h2>
        <ul className="final-review__list">
          <li>
            {resumo.ambientesComEvidencia} de {plural(resumo.ambientesTotal, "ambiente", "ambientes")} com fotos aproveitáveis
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
          {inconclusivos > 0 ? (
            <li className="final-review__lacuna">
              {plural(inconclusivos, "esclarecimento por foto sem conclusão", "esclarecimentos por foto sem conclusão")}
            </li>
          ) : null}
          {dispensados > 0 ? (
            <li className="final-review__lacuna">
              {dispensados === 1 ? "1 ponto seguiu sem esclarecimento" : `${dispensados} pontos seguiram sem esclarecimento`}
            </li>
          ) : null}
        </ul>
        <p className="final-review__aviso">
          {parcial
            ? "Depois de gerar o relatório parcial, ele não pode ser alterado."
            : "Depois de finalizar, o relatório não pode ser alterado."}
        </p>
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
            {finalizando ? "Finalizando..." : parcial ? "Gerar relatório parcial" : "Finalizar vistoria"}
          </button>
        </div>
      </section>
    </div>
  );
}
