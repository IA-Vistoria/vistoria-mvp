import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ImovelNovoScreen } from "./ImovelNovoScreen";

const { back } = vi.hoisted(() => ({ back: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ back, push: vi.fn() }),
}));

vi.mock("./vistoria-service", () => ({
  criarVistoria: vi.fn(),
}));

describe("ImovelNovoScreen", () => {
  beforeEach(() => back.mockReset());

  it("mantém o cadastro em duas etapas dentro da linguagem visual v1", async () => {
    const user = userEvent.setup();
    render(<ImovelNovoScreen />);

    expect(screen.getByRole("main").classList.contains("new-inspection")).toBe(true);
    expect(screen.getByRole("heading", { name: "Qual imóvel você vai receber?" })).toBeDefined();

    await user.type(screen.getByLabelText("Endereço"), "Rua A, 10");
    await user.click(screen.getByRole("button", { name: "Continuar" }));
    expect(screen.getByRole("heading", { name: "Como são os ambientes?" })).toBeDefined();
  });
});
