import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getSession, removeSession } from "@/lib/auth";
import { ProfileScreen } from "./ProfileScreen";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
}));

vi.mock("@/lib/auth", () => ({
  getSession: vi.fn(),
  removeSession: vi.fn(),
}));

describe("ProfileScreen", () => {
  beforeEach(() => {
    replace.mockReset();
    vi.mocked(removeSession).mockReset();
    vi.mocked(getSession).mockReturnValue({
      token: "token",
      tipo: "Bearer",
      usuarioId: 7,
      nome: "Cliente Vistoria",
      perfil: "ROLE_CLIENTE",
    });
  });

  it("apresenta identidade, itens futuros honestos e faz logout acessível", () => {
    render(<ProfileScreen />);

    expect(screen.getByRole("main").className).toContain("profile-screen");
    expect(screen.getByRole("heading", { name: "Perfil" })).toBeTruthy();
    expect(screen.getByText("Cliente Vistoria")).toBeTruthy();
    expect(screen.queryByText(/Ainda não disponível/i)).toBeNull();
    expect(screen.queryByText(/Ainda não disponíveis/i)).toBeNull();
    expect(screen.queryByText("Lembretes")).toBeNull();
    expect(screen.queryByText("Prazo de garantia")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Sair da conta" }));

    expect(removeSession).toHaveBeenCalledOnce();
    expect(replace).toHaveBeenCalledWith("/login");
  });
});
