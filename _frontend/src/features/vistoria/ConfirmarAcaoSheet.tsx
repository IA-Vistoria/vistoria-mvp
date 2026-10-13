"use client";

import { useEffect, useRef } from "react";

interface ConfirmarAcaoSheetProps {
  title: string;
  description: string;
  confirmLabel: string;
  returnFocusTo: HTMLElement | null;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmarAcaoSheet({ title, description, confirmLabel, returnFocusTo, onConfirm, onClose }: ConfirmarAcaoSheetProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef(onClose);

  useEffect(() => { closeRef.current = onClose; }, [onClose]);

  useEffect(() => {
    cancelRef.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
      }
      if (event.key !== "Tab") return;
      const controls = Array.from(dialogRef.current?.querySelectorAll<HTMLButtonElement>("button:not([tabindex='-1'])") ?? []);
      if (!controls.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (!dialogRef.current?.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      if (returnFocusTo?.isConnected) returnFocusTo.focus();
    };
  }, [returnFocusTo]);

  return (
    <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="confirmar-acao-title"
      aria-describedby="confirmar-acao-description" className="confirm-action">
      <button type="button" className="confirm-action__backdrop" aria-label="Fechar confirmação" tabIndex={-1} onClick={onClose} />
      <div className="confirm-action__sheet">
        <h2 id="confirmar-acao-title">{title}</h2>
        <p id="confirmar-acao-description">{description}</p>
        <div className="confirm-action__actions">
          <button ref={cancelRef} type="button" className="button button--secondary" onClick={onClose}>Voltar</button>
          <button type="button" className="button button--danger" onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}
