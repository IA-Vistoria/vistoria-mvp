import { useEffect, useRef, type RefObject } from "react";

/** Limite de teclado do modal; restaurar o gatilho não exige estado duplicado. */
export function useDialogFocus(
  dialogRef: RefObject<HTMLElement | null>,
  initialFocusRef: RefObject<HTMLElement | null>,
  onClose: () => void,
) {
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);

  useEffect(() => {
    const anterior = document.activeElement;
    initialFocusRef.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      // Um aviso pode abrir sobre outro modal (câmera sobre detalhe). Só o
      // último modal responde ao teclado, sem fechar ou capturar foco do anterior.
      const modais = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
      if (modais.length > 0 && modais.item(modais.length - 1) !== dialogRef.current) return;
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      // Uma travessia única conserva ordem do DOM também no seletor scoped do jsdom.
      const controles = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>("*") ?? [])
        .filter((elemento) => elemento.matches("button,input,textarea,select,a[href],[tabindex]")
          && !elemento.matches(":disabled") && elemento.tabIndex >= 0 && !elemento.closest("[hidden],[inert]"));
      const primeiro = controles[0];
      const ultimo = controles.at(-1);
      if (!primeiro || !ultimo) return;
      if (!dialogRef.current?.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? ultimo : primeiro).focus();
      } else if (event.shiftKey && document.activeElement === primeiro) {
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
      if (anterior instanceof HTMLElement && anterior.isConnected) anterior.focus();
    };
  }, [dialogRef, initialFocusRef]);
}
