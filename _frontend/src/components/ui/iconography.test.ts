import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const COMPONENTES_COM_ICONOGRAFIA = [
  "src/components/nav/TabBar.tsx",
  "src/features/home/HomeScreen.tsx",
  "src/features/vistoria/AmbientesScreen.tsx",
  "src/features/vistoria/CapturaScreen.tsx",
  "src/features/vistoria/ChecklistScreen.tsx",
  "src/features/vistoria/GerandoScreen.tsx",
  "src/features/vistoria/ImovelNovoScreen.tsx",
  "src/features/vistoria/PlanoScreen.tsx",
  "src/features/vistoria/RelatorioScreen.tsx",
  "src/features/vistoria/VerificacaoScreen.tsx",
];

describe("iconografia do fluxo v1", () => {
  it("não usa emoji ou glifo textual como ícone funcional", () => {
    const fonte = COMPONENTES_COM_ICONOGRAFIA
      .map((arquivo) => readFileSync(arquivo, "utf8"))
      .join("\n");

    expect(fonte).not.toMatch(/[⏳⚠✓‹›]/u);
  });
});
