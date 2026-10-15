import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useAutoScroll } from "./use-auto-scroll";

function container(): HTMLDivElement {
  const element = document.createElement("div");
  Object.defineProperty(element, "clientHeight", { value: 100 });
  Object.defineProperty(element, "scrollHeight", { value: 500 });
  return element;
}

describe("useAutoScroll", () => {
  it("preserva a leitura longe do fim e informa novas mensagens", () => {
    const { result } = renderHook(() => useAutoScroll());
    const element = container();
    result.current.containerRef.current = element;
    element.scrollTop = 100;
    act(() => result.current.onScroll());
    act(() => result.current.onContentChange());
    expect(element.scrollTop).toBe(100);
    expect(result.current.hasNewMessages).toBe(true);
    act(() => result.current.scrollToLatest());
    expect(element.scrollTop).toBe(500);
    expect(result.current.hasNewMessages).toBe(false);
  });

  it("acompanha atualização quando já estava perto do fim", () => {
    const { result } = renderHook(() => useAutoScroll());
    const element = container();
    result.current.containerRef.current = element;
    element.scrollTop = 340;
    act(() => result.current.onScroll());
    act(() => result.current.onContentChange());
    expect(element.scrollTop).toBe(500);
    expect(result.current.hasNewMessages).toBe(false);
  });

  describe("âncora no início do item", () => {
    function alvoEm(topo: number): HTMLElement {
      const alvo = document.createElement("div");
      Object.defineProperty(alvo, "offsetTop", { value: topo });
      return alvo;
    }

    it("posiciona no começo do item e não rola até o fim nem mostra o aviso quando o conteúdo cresce", () => {
      const { result } = renderHook(() => useAutoScroll());
      const element = container();
      result.current.containerRef.current = element;
      act(() => result.current.ancorarNoInicio(alvoEm(200)));
      expect(element.scrollTop).toBe(192); // 8px de respiro acima do título do item
      act(() => result.current.onContentChange()); // foto carregou, card cresceu
      expect(element.scrollTop).toBe(192);
      expect(result.current.hasNewMessages).toBe(false);
    });

    it("o evento de rolagem causado pela própria âncora não solta a âncora", () => {
      const { result } = renderHook(() => useAutoScroll());
      const element = container();
      result.current.containerRef.current = element;
      act(() => result.current.ancorarNoInicio(alvoEm(200)));
      act(() => result.current.onScroll());
      act(() => result.current.onContentChange());
      expect(element.scrollTop).toBe(192);
    });

    it("quando a pessoa rola, volta ao comportamento normal", () => {
      const { result } = renderHook(() => useAutoScroll());
      const element = container();
      result.current.containerRef.current = element;
      act(() => result.current.ancorarNoInicio(alvoEm(200)));
      element.scrollTop = 120; // arrastou para cima
      act(() => result.current.onScroll());
      act(() => result.current.onContentChange());
      expect(element.scrollTop).toBe(120);
      expect(result.current.hasNewMessages).toBe(true);
    });

    it("ao responder, soltarAncora devolve o acompanhamento do fim da conversa", () => {
      const { result } = renderHook(() => useAutoScroll());
      const element = container();
      result.current.containerRef.current = element;
      act(() => result.current.ancorarNoInicio(alvoEm(200)));
      act(() => result.current.soltarAncora());
      act(() => result.current.onContentChange());
      expect(element.scrollTop).toBe(500);
      expect(result.current.hasNewMessages).toBe(false);
    });
  });

  describe("resposta nova (captura)", () => {
    function alvoEm(topo: number): HTMLElement {
      const alvo = document.createElement("div");
      Object.defineProperty(alvo, "offsetTop", { value: topo });
      return alvo;
    }

    it("resposta longa demais para caber: para no começo dela, não no fim", () => {
      const { result } = renderHook(() => useAutoScroll());
      const element = container(); // fim de rolagem = 500 - 100 = 400
      result.current.containerRef.current = element;
      act(() => result.current.mostrarNovoConteudo(alvoEm(200)));
      expect(element.scrollTop).toBe(192);
      expect(result.current.hasNewMessages).toBe(false);
      act(() => result.current.onContentChange()); // miniatura carregou depois
      expect(element.scrollTop).toBe(192);
    });

    it("resposta que cabe inteira junto com o que vem depois: acompanha o fim como antes", () => {
      const { result } = renderHook(() => useAutoScroll());
      const element = container();
      result.current.containerRef.current = element;
      act(() => result.current.mostrarNovoConteudo(alvoEm(450)));
      expect(element.scrollTop).toBe(500);
      act(() => result.current.onContentChange());
      expect(element.scrollTop).toBe(500);
    });

    it("quem está lendo mensagens antigas não é puxado: só vê o aviso", () => {
      const { result } = renderHook(() => useAutoScroll());
      const element = container();
      result.current.containerRef.current = element;
      element.scrollTop = 100;
      act(() => result.current.onScroll());
      act(() => result.current.mostrarNovoConteudo(alvoEm(200)));
      expect(element.scrollTop).toBe(100);
      expect(result.current.hasNewMessages).toBe(true);
    });

    it("sem resposta nova, vale o comportamento normal", () => {
      const { result } = renderHook(() => useAutoScroll());
      const element = container();
      result.current.containerRef.current = element;
      act(() => result.current.mostrarNovoConteudo(null));
      expect(element.scrollTop).toBe(500);
    });
  });
});
