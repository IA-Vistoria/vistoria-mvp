import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("fundações visuais", () => {
  it("define a paleta oficial do protótipo v1", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    const tokens = css.match(/:root\s*\{[\s\S]*?\n\}/)?.[0] ?? "";

    expect(tokens).toContain("--ink: #14211F");
    expect(tokens).toContain("--canvas: #F5F5F2");
    expect(tokens).toContain("--border: #E8E8E3");
    expect(tokens).toContain("--primary: #0F766E");
    expect(tokens).toContain("--lav: #ECE9FB");
    // Paleta anterior ("Lente Operacional"), não deve voltar.
    expect(tokens).not.toContain("#f3f1e9");
    expect(tokens).not.toContain("#102a2e");
  });

  it("não usa vidro decorativo (backdrop-filter)", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(css).not.toMatch(/backdrop-filter:\s*blur/i);
  });

  it("protege movimento reduzido e alvos de toque mínimos", () => {
    const css = readFileSync("src/app/globals.css", "utf8");

    expect(css).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/i);
    expect(css).toMatch(/\.back-button[\s\S]*?min-width:\s*44px/);
    expect(css).toMatch(/\.back-button[\s\S]*?min-height:\s*44px/);
    expect(css).toMatch(/\.tab-bar__item[\s\S]*?min-height:\s*44px/);
    expect(css).toMatch(/\.chip[\s\S]*?min-height:\s*44px/);
    expect(css).toMatch(/\.complemento-card \.button\s*\{\s*min-height:\s*44px/);
    expect(css).toMatch(/\.complemento-sheet__actions \.button\s*\{\s*min-height:\s*44px/);
    expect(css).toMatch(/\.complemento-entry__actions \.button\s*\{\s*min-height:\s*44px/);
  });

  it("o retorno à revisão não encolhe nem fica sob a área de conversa", () => {
    const css = readFileSync("src/app/globals.css", "utf8");

    expect(css).toMatch(/\.complemento-retorno\s*\{[^}]*flex:\s*0 0 auto[^}]*position:\s*relative[^}]*z-index:\s*2/);
  });

  it("a marcação do sheet do complemento é ancorada na imagem e não no container", () => {
    const css = readFileSync("src/app/globals.css", "utf8");

    expect(css).toMatch(/\.complemento-sheet__imagem\s*\{[^}]*position:\s*relative[^}]*display:\s*inline-block/);
    expect(css).toMatch(/\.complemento-sheet__imagem img\s*\{[^}]*max-height:\s*220px/);
  });

  it("o sheet do complemento respeita a safe-area e não escapa da altura da tela", () => {
    const css = readFileSync("src/app/globals.css", "utf8");

    expect(css).toMatch(/\.complemento-sheet__panel[\s\S]*?env\(safe-area-inset-bottom\)/);
    expect(css).toMatch(/\.complemento-sheet__panel[\s\S]*?max-height:\s*92dvh/);
  });

  it("adapta o rodapé da tela à safe-area do iOS", () => {
    const css = readFileSync("src/app/globals.css", "utf8");

    expect(css).toMatch(/\.screen__footer[\s\S]*?env\(safe-area-inset-bottom/);
  });
});
