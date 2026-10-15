"use client";

import { useRef } from "react";
import { Camera } from "lucide-react";

import { dicaParaPonto } from "./complemento-captura";
import type { PontoComplementavel } from "./complemento-captura";
import { useDialogFocus } from "./use-dialog-focus";

interface ComplementoCaptureSheetProps {
  ponto: PontoComplementavel;
  /** Foto original já carregada pela captura; `undefined` enquanto baixa, `null` se indisponível. */
  miniaturaOriginal: string | null | undefined;
  enviando: boolean;
  erro: string;
  onCamera: (acionador: HTMLElement) => void;
  onGaleria: () => void;
  onCancelar: () => void;
}

/**
 * Pede uma única foto de detalhe de um ponto indicado. Mostra a foto original com a área marcada
 * para a pessoa saber exatamente o que fotografar; a câmera só é pedida quando ela escolhe fotografar.
 */
export function ComplementoCaptureSheet({
  ponto,
  miniaturaOriginal,
  enviando,
  erro,
  onCamera,
  onGaleria,
  onCancelar,
}: ComplementoCaptureSheetProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<HTMLButtonElement>(null);
  useDialogFocus(dialogRef, cameraRef, onCancelar);
  const area = ponto.area;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="complemento-sheet-title"
      className="complemento-sheet"
    >
      <div onClick={enviando ? undefined : onCancelar} className="complemento-sheet__backdrop" />
      <div className="complemento-sheet__panel">
        <h2 id="complemento-sheet-title">Detalhe do ponto</h2>
        <p className="complemento-sheet__ponto">
          <strong>{ponto.titulo}</strong>
          {ponto.localizacao ? <span> · {ponto.localizacao}</span> : null}
        </p>
        <div className="complemento-sheet__original">
          {miniaturaOriginal ? (
            // A marcação é ancorada na própria imagem (não no container): com a foto menor que a caixa,
            // percentuais do container apontariam para fora dela.
            <div className="complemento-sheet__imagem">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={miniaturaOriginal} alt={`Foto original do ponto: ${ponto.titulo}`} />
              {area ? (
                <span
                  className="complemento-sheet__area"
                  aria-hidden="true"
                  style={{
                    left: `${area.x * 100}%`,
                    top: `${area.y * 100}%`,
                    width: `${area.largura * 100}%`,
                    height: `${area.altura * 100}%`,
                  }}
                />
              ) : null}
            </div>
          ) : (
            <span>{miniaturaOriginal === null ? "Foto original indisponível" : "Carregando a foto original…"}</span>
          )}
        </div>
        <p className="complemento-sheet__dica">{dicaParaPonto(ponto)}</p>
        {erro ? <div className="form-alert" role="alert"><strong>{erro}</strong>{erro === "Uma foto por ponto" ? <span> Escolha só uma imagem do ponto indicado.</span> : null}</div> : null}
        <div className="complemento-sheet__actions">
          <button
            ref={cameraRef}
            type="button"
            className="button button--primary"
            disabled={enviando}
            onClick={(event) => onCamera(event.currentTarget)}
          >
            <Camera size={20} aria-hidden="true" />
            {enviando ? "Enviando…" : "Tirar foto do detalhe"}
          </button>
          <button type="button" className="button button--secondary" disabled={enviando} onClick={onGaleria}>
            Escolher da galeria
          </button>
          <button type="button" className="button button--ghost" disabled={enviando} onClick={onCancelar}>
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}
