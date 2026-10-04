import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("fundações visuais", () => {
  it("define a paleta extraída do protótipo (claro, sem Lente Operacional)", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    const tokens = css.match(/:root\s*\{[\s\S]*?\n\}/)?.[0] ?? "";

    expect(tokens).toContain("--ink: #121316");
    expect(tokens).toContain("--canvas: #f6f7f9");
    expect(tokens).toContain("--primary: #0f766e");
    // Paleta anterior ("Lente Operacional"), não deve voltar.
    expect(tokens).not.toContain("#f3f1e9");
    expect(tokens).not.toContain("#102a2e");
  });

  it("não usa vidro decorativo (backdrop-filter)", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(css).not.toMatch(/backdrop-filter:\s*blur/i);
  });
});
