import { useRef, useState } from "react";

const LIMIAR_FIM = 80;
const RESPIRO_ANCORA = 8;

/**
 * Mantém o leitor no fim somente enquanto ele mesmo não voltou para mensagens antigas.
 *
 * Âncora: ao abrir um item novo (ex.: um apontamento da verificação) a tela deve mostrar o início dele — título,
 * pergunta e foto — e não o fim do conteúdo, que ainda vai crescer (foto, cartão, dúvidas). Enquanto ancorado,
 * o crescimento do conteúdo não rola a tela nem acende o aviso "Novas mensagens", que é só para mensagens novas.
 */
export function useAutoScroll() {
  const containerRef = useRef<HTMLDivElement>(null);
  const pinnedRef = useRef(true);
  const ancoraTopoRef = useRef<number | null>(null);
  const [hasNewMessages, setHasNewMessages] = useState(false);

  function onScroll() {
    const element = containerRef.current;
    if (!element) return;
    const ancora = ancoraTopoRef.current;
    if (ancora !== null) {
      // Evento causado pela própria âncora (ou por nada): continua ancorado. Se a pessoa rolou, solta.
      if (Math.abs(element.scrollTop - ancora) <= 1) return;
      ancoraTopoRef.current = null;
    }
    pinnedRef.current = element.scrollHeight - element.clientHeight - element.scrollTop < LIMIAR_FIM;
    if (pinnedRef.current) setHasNewMessages(false);
  }

  function onContentChange() {
    const element = containerRef.current;
    if (!element) return;
    if (ancoraTopoRef.current !== null) return;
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
    ancoraTopoRef.current = null;
    element.scrollTop = element.scrollHeight;
    pinnedRef.current = true;
    setHasNewMessages(false);
  }

  /** Mostra o início de `alvo` e fica ali até a pessoa rolar ou responder. */
  function ancorarNoInicio(alvo: HTMLElement | null) {
    const element = containerRef.current;
    if (!element || !alvo) return;
    const topo = Math.max(0, alvo.offsetTop - RESPIRO_ANCORA);
    element.scrollTop = topo;
    ancoraTopoRef.current = topo;
    pinnedRef.current = false;
    setHasNewMessages(false);
  }

  /**
   * Resposta nova chegou (ex.: análise de uma foto). Se ela e o que vem depois cabem na tela, acompanha o fim como
   * sempre; se não cabem, para no começo dela — rolar até o fim cortaria o início da resposta. Quem está lendo
   * mensagens antigas não é puxado.
   */
  function mostrarNovoConteudo(alvo: HTMLElement | null) {
    const element = containerRef.current;
    if (!element || !alvo || ancoraTopoRef.current !== null || !pinnedRef.current) {
      onContentChange();
      return;
    }
    const topo = Math.max(0, alvo.offsetTop - RESPIRO_ANCORA);
    if (topo >= element.scrollHeight - element.clientHeight) {
      onContentChange();
      return;
    }
    ancorarNoInicio(alvo);
  }

  /** A pessoa agiu (ex.: respondeu): volta a acompanhar o fim da conversa, sem rolar agora. */
  function soltarAncora() {
    ancoraTopoRef.current = null;
    pinnedRef.current = true;
  }

  return {
    containerRef, onScroll, onContentChange, scrollToLatest, hasNewMessages, ancorarNoInicio, soltarAncora, mostrarNovoConteudo,
  };
}
