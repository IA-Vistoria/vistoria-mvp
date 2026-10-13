import { useRef, useState } from "react";

const LIMIAR_FIM = 80;

/** Mantém o leitor no fim somente enquanto ele mesmo não voltou para mensagens antigas. */
export function useAutoScroll() {
  const containerRef = useRef<HTMLDivElement>(null);
  const pinnedRef = useRef(true);
  const [hasNewMessages, setHasNewMessages] = useState(false);

  function onScroll() {
    const element = containerRef.current;
    if (!element) return;
    pinnedRef.current = element.scrollHeight - element.clientHeight - element.scrollTop < LIMIAR_FIM;
    if (pinnedRef.current) setHasNewMessages(false);
  }

  function onContentChange() {
    const element = containerRef.current;
    if (!element) return;
    if (pinnedRef.current) {
      element.scrollTop = element.scrollHeight;
      setHasNewMessages(false);
    } else {
      setHasNewMessages(true);
    }
  }

  function scrollToLatest() {
    const element = containerRef.current;
    if (!element) return;
    element.scrollTop = element.scrollHeight;
    pinnedRef.current = true;
    setHasNewMessages(false);
  }

  return { containerRef, onScroll, onContentChange, scrollToLatest, hasNewMessages };
}
