"use client";

import { useRef } from "react";
import { Camera } from "lucide-react";

import { useDialogFocus } from "./use-dialog-focus";

interface CameraPermissionSheetProps {
  onAllow: () => void;
  onDismiss: () => void;
}

/**
 * Orientação mostrada só quando a pessoa pede para fotografar. Não concede
 * nada: o navegador ou o sistema pode pedir a permissão logo depois.
 */
export function CameraPermissionSheet({ onAllow, onDismiss }: CameraPermissionSheetProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const continuarRef = useRef<HTMLButtonElement>(null);
  useDialogFocus(dialogRef, continuarRef, onDismiss);

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="camera-sheet-title"
      className="camera-permission"
    >
      <div onClick={onDismiss} className="camera-permission__backdrop" />
      <div className="camera-permission__sheet">
        <span className="camera-permission__icon" aria-hidden="true"><Camera size={22} /></span>
        <h2 id="camera-sheet-title">Antes de abrir a câmera</h2>
        <p>
          As fotos são analisadas por um serviço de inteligência artificial e ficam guardadas na sua vistoria.
          O navegador ou o sistema pode pedir sua permissão para usar a câmera em seguida.
        </p>
        <div className="camera-permission__actions">
          <button ref={continuarRef} className="button button--primary" onClick={onAllow}>
            Continuar para a câmera
          </button>
          <button className="button button--ghost" onClick={onDismiss}>
            Agora não
          </button>
        </div>
      </div>
    </div>
  );
}
