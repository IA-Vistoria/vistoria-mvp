"use client";

import { useEffect, useRef } from "react";
import { RoomChecklistBar, type RoomChecklistBarProps } from "./RoomChecklistBar";

interface RoomChecklistSheetProps extends Omit<RoomChecklistBarProps, "compact" | "onOpenChecklist" | "className"> {
  returnFocusTo: HTMLElement;
  onClose: () => void;
}

export function RoomChecklistSheet({ returnFocusTo, onClose, ...checklist }: RoomChecklistSheetProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);

  useEffect(() => {
    closeButtonRef.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
      }
      if (event.key !== "Tab") return;
      const controls = Array.from(dialogRef.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled):not([tabindex='-1'])") ?? []);
      const first = controls[0];
      const last = controls.at(-1);
      if (!first || !last) return;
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
      if (returnFocusTo.isConnected) returnFocusTo.focus();
    };
  }, [returnFocusTo]);

  return (
    <div ref={dialogRef} className="room-checklist-sheet" role="dialog" aria-modal="true"
      aria-labelledby="room-checklist-title">
      <button type="button" className="room-checklist-sheet__backdrop" tabIndex={-1}
        aria-label="Fechar checklist" onClick={onClose} />
      <section className="room-checklist-sheet__panel">
        <h2 id="room-checklist-title">Checklist {checklist.ambienteNome ? `da ${checklist.ambienteNome}` : "do ambiente"}</h2>
        <div className="room-checklist-sheet__body">
          <RoomChecklistBar {...checklist} />
        </div>
        <button ref={closeButtonRef} type="button" className="button button--primary" onClick={onClose}>
          Voltar à captura
        </button>
      </section>
    </div>
  );
}
