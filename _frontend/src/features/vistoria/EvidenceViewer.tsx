"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Minus, Plus, X } from "lucide-react";

import type { AreaMarcada } from "./types";

export interface FotoEvidencia {
  imagemId: number;
  legenda: string;
  /** Marcação do achado nesta mesma foto; nunca reaproveitada em outra foto do grupo. */
  areaMarcada: AreaMarcada | null;
}

interface EvidenceViewerProps {
  fotos: FotoEvidencia[];
  carregarUrl: (imagemId: number) => Promise<string>;
  returnFocusTo: HTMLElement;
  onClose: () => void;
  onFalhaImagem?: (imagemId: number) => void;
}

const ZOOM_MIN = 1;
const ZOOM_MAX = 3;
const ZOOM_PASSO = 0.5;

// Resultado ligado à chave (foto + tentativa): resultado de outra chave = carregando.
type ResultadoFoto = { chave: string; url: string | null };

export function EvidenceViewer({ fotos, carregarUrl, returnFocusTo, onClose, onFalhaImagem }: EvidenceViewerProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const fecharRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);

  const [indice, setIndice] = useState(0);
  const [zoom, setZoom] = useState(ZOOM_MIN);
  const [tentativa, setTentativa] = useState(0);
  const [resultado, setResultado] = useState<ResultadoFoto | null>(null);
  const foto = fotos[indice];
  const chave = `${foto.imagemId}-${tentativa}`;
  const estado = resultado?.chave !== chave
    ? { status: "carregando" as const }
    : resultado.url
      ? { status: "pronta" as const, url: resultado.url }
      : { status: "erro" as const };

  useEffect(() => {
    let ativo = true;
    carregarUrl(foto.imagemId)
      .then((url) => { if (ativo) setResultado({ chave, url }); })
      .catch(() => { if (ativo) setResultado({ chave, url: null }); });
    return () => { ativo = false; };
  }, [carregarUrl, foto.imagemId, chave]);

  useEffect(() => {
    fecharRef.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const controles = Array.from(dialogRef.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);
      const primeiro = controles[0];
      const ultimo = controles.at(-1);
      if (!primeiro || !ultimo) return;
      if (event.shiftKey && document.activeElement === primeiro) {
        event.preventDefault();
        ultimo.focus();
      } else if (!event.shiftKey && document.activeElement === ultimo) {
        event.preventDefault();
        primeiro.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      if (returnFocusTo.isConnected) returnFocusTo.focus();
    };
  }, [returnFocusTo]);

  function irPara(proximo: number) {
    setIndice(proximo);
    setZoom(ZOOM_MIN);
  }

  const posicao = `Foto ${indice + 1} de ${fotos.length}`;
  const legenda = `${posicao} · ${foto.legenda}${foto.areaMarcada ? " · área aproximada marcada" : ""}`;
  const area = foto.areaMarcada;

  return (
    <div ref={dialogRef} className="evidence-viewer" role="dialog" aria-modal="true" aria-labelledby="evidence-viewer-title">
      <section className="evidence-viewer__panel">
        <header className="evidence-viewer__header">
          <h2 id="evidence-viewer-title">Fotos do apontamento</h2>
          <button ref={fecharRef} type="button" className="evidence-viewer__icon" aria-label="Fechar fotos" onClick={onClose}>
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <div className="evidence-viewer__stage">
          {estado.status === "carregando" ? <p>Carregando foto…</p> : null}
          {estado.status === "erro" ? (
            <div className="form-alert" role="alert">
              <p>Não foi possível carregar esta foto.</p>
              <button type="button" className="button button--secondary" onClick={() => setTentativa((t) => t + 1)}>
                Tentar novamente
              </button>
            </div>
          ) : null}
          {estado.status === "pronta" ? (
            <div className="evidence-viewer__frame" style={{ width: `${zoom * 100}%` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={estado.url}
                alt={`${posicao} do apontamento · ${foto.legenda}`}
                onError={() => {
                  onFalhaImagem?.(foto.imagemId);
                  setResultado({ chave, url: null });
                }}
              />
              {area ? (
                <span
                  className="evidence-viewer__marca"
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
          ) : null}
        </div>

        <p className="evidence-viewer__legenda">{legenda}</p>

        <div className="evidence-viewer__controls">
          <button type="button" className="evidence-viewer__icon" aria-label="Foto anterior"
            disabled={indice === 0} onClick={() => irPara(indice - 1)}>
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <button type="button" className="evidence-viewer__icon" aria-label="Reduzir"
            disabled={zoom <= ZOOM_MIN} onClick={() => setZoom((z) => Math.max(ZOOM_MIN, z - ZOOM_PASSO))}>
            <Minus size={20} aria-hidden="true" />
          </button>
          <span role="status" className="evidence-viewer__zoom">Zoom {Math.round(zoom * 100)}%</span>
          <button type="button" className="evidence-viewer__icon" aria-label="Ampliar"
            disabled={zoom >= ZOOM_MAX} onClick={() => setZoom((z) => Math.min(ZOOM_MAX, z + ZOOM_PASSO))}>
            <Plus size={20} aria-hidden="true" />
          </button>
          <button type="button" className="evidence-viewer__icon" aria-label="Próxima foto"
            disabled={indice >= fotos.length - 1} onClick={() => irPara(indice + 1)}>
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
