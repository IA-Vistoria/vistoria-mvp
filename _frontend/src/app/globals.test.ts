import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("fundações visuais", () => {
  it("mantém os tokens oficiais do v1 e troca o lilás pela família sálvia (interface premium)", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    const tokens = css.match(/:root\s*\{[\s\S]*?\n\}/)?.[0] ?? "";

    expect(tokens).toContain("--ink: #14211F");
    expect(tokens).toContain("--canvas: #F5F5F2");
    expect(tokens).toContain("--border: #E8E8E3");
    expect(tokens).toContain("--primary: #0F766E");
    expect(tokens).toMatch(/--tint:\s*#[0-9A-Fa-f]{6}/);
    // Segunda cor de destaque (lilás) saiu de todos os componentes: um só destaque, o verde.
    expect(css).not.toMatch(/var\(--lav/);
    expect(tokens).not.toMatch(/--lav/);
    // Paleta anterior ("Lente Operacional"), não deve voltar.
    expect(tokens).not.toContain("#f3f1e9");
    expect(tokens).not.toContain("#102a2e");
  });

  it("títulos de tela usam a fonte de exibição e o corpo segue na Inter", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    const layout = readFileSync("src/app/layout.tsx", "utf8");
    expect(layout).toMatch(/FrauncesVariable\.woff2/);
    expect(css).toMatch(/--font-display:\s*var\(--font-fraunces\)/);
    for (const seletor of [".home-header__greeting h1", ".report-hero h1", ".screen__header h1"]) {
      expect(css).toMatch(new RegExp(`${seletor.replace(/[.]/g, "\\.")}[^{]*\\{[^}]*font-family:\\s*var\\(--font-display\\)`));
    }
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

  describe("contraste de texto (WCAG AA 4,5:1)", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    const tokens = css.match(/:root\s*\{[\s\S]*?\n\}/)?.[0] ?? "";
    const token = (nome: string) => tokens.match(new RegExp(`--${nome}:\\s*(#[0-9a-fA-F]{6})`))?.[1] ?? "";
    const luminancia = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const razao = (a: string, b: string) => {
      const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m);
      return (x + 0.05) / (y + 0.05);
    };
    const regra = (seletor: string) => css.match(new RegExp(`${seletor.replace(/[.]/g, "\\.")}\\s*\\{([^}]*)\\}`))?.[1] ?? "";

    it("rótulos inativos da barra inferior usam um tom legível sobre branco", () => {
      const cor = regra(".tab-bar__item").match(/color:\s*var\(--([a-z-]+)\)/)?.[1] ?? "";
      expect(cor).toBe("muted");
      expect(razao(token("muted"), "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
    });

    it("texto do herói do relatório é legível sobre a superfície sálvia", () => {
      const cor = regra(".report-hero p").match(/color:\s*var\(--([a-z-]+)\)/)?.[1] ?? "";
      expect(cor).toBe("muted-strong");
      expect(razao(token("muted-strong"), token("tint"))).toBeGreaterThanOrEqual(4.5);
      expect(razao(token("tintt"), token("tint"))).toBeGreaterThanOrEqual(4.5);
    });

    it("filtros do Início e respostas secundárias são legíveis sobre o trilho", () => {
      expect(regra(".home-filters button")).toBeTruthy();
      expect(razao(token("muted-strong"), token("track"))).toBeGreaterThanOrEqual(4.5);
    });

    it("superfícies verde-tinta (alto padrão) mantêm texto e realces legíveis", () => {
      for (const fundo of ["tinta-900", "tinta-800"]) {
        expect(razao("#FFFFFF", token(fundo))).toBeGreaterThanOrEqual(4.5);
        expect(razao(token("tinta-texto"), token(fundo))).toBeGreaterThanOrEqual(4.5);
        expect(razao(token("champanhe"), token(fundo))).toBeGreaterThanOrEqual(4.5);
      }
    });

    it("champanhe como texto sobre fundos claros passa no AA", () => {
      for (const fundo of ["#FFFFFF", token("canvas"), token("champanhe-suave")]) {
        expect(razao(token("champanhe-texto"), fundo)).toBeGreaterThanOrEqual(4.5);
      }
    });

    it("estado vazio da Home (sobre sálvia) usa o mesmo tom reforçado", () => {
      expect(regra(".home-empty-card p")).toMatch(/color:\s*var\(--muted-strong\)/);
    });

    it("ação destrutiva usa token de perigo legível sobre o fundo", () => {
      expect(razao(token("danger"), token("canvas"))).toBeGreaterThanOrEqual(4.5);
      const perfil = readFileSync("src/features/profile/ProfileScreen.tsx", "utf8");
      expect(perfil).not.toMatch(/#dc2626/i);
    });
  });

  it("rodapé do relatório pronto ocupa duas linhas e respeita a largura de leitura", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    const regra = css.match(/\.report-footer\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(regra).toMatch(/display:\s*grid/);
    expect(regra).toMatch(/grid-template-columns:\s*1fr 1fr/);
    expect(regra).toMatch(/padding-inline:\s*max\(16px/);
  });
});
