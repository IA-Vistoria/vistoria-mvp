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
});
