import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ImovelNovoScreen } from "./ImovelNovoScreen";
import { ProfileScreen } from "@/features/profile/ProfileScreen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() }),
}));

vi.mock("@/lib/auth", () => ({
  getSession: () => ({ nome: "Testador", perfil: "ROLE_CLIENTE" }),
  removeSession: vi.fn(),
}));

describe("Guarda de telas sem promessas não implementadas (G6)", () => {
  const TERMOS_PROIBIDOS = [
    /em breve/i,
    /em construção/i,
    /ainda não disponível/i,
    /ainda não disponíveis/i,
  ];

  it("ImovelNovoScreen não contém promessas nem 'em breve'", () => {
    const { container } = render(<ImovelNovoScreen />);
    const text = container.textContent || "";

    for (const termo of TERMOS_PROIBIDOS) {
      expect(text).not.toMatch(termo);
    }
  });

  it("ProfileScreen não contém promessas nem 'ainda não disponível'", () => {
    const { container } = render(<ProfileScreen />);
    const text = container.textContent || "";

    for (const termo of TERMOS_PROIBIDOS) {
      expect(text).not.toMatch(termo);
    }
  });
});
