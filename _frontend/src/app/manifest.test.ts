import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import manifest from "./manifest";

describe("identidade do aplicativo", () => {
  it("publica ícone e manifest para o navegador e a tela inicial", () => {
    expect(existsSync("src/app/icon.svg")).toBe(true);
    const icone = readFileSync("src/app/icon.svg", "utf8");
    expect(icone).toContain("<svg");
    expect(icone).not.toContain("c2pa"); // sem metadados embutidos
    expect(icone.length).toBeLessThan(2000);

    const m = manifest();
    expect(m.name).toBe("Vistoria");
    expect(m.display).toBe("standalone");
    expect(m.lang).toBe("pt-BR");
    expect(m.start_url).toBe("/");
    expect(m.theme_color).toBe("#0F766E");
    expect(m.icons?.[0]).toMatchObject({ src: "/icon.svg", type: "image/svg+xml", sizes: "any" });
  });
});
