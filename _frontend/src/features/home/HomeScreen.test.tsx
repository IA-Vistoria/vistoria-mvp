import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HomeScreen } from "./HomeScreen";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

vi.mock("@/lib/auth", () => ({
  getSession: () => ({ nome: "Marcelo", perfil: "ROLE_CLIENTE" }),
}));

vi.mock("@/features/vistoria/vistoria-service", () => ({
  listarMinhasVistorias: vi.fn(),
}));

import { listarMinhasVistorias } from "@/features/vistoria/vistoria-service";

describe("HomeScreen", () => {
  beforeEach(() => {
    push.mockReset();
    vi.mocked(listarMinhasVistorias).mockResolvedValue({
      content: [],
      pagina: 0,
      tamanho: 10,
      totalElementos: 0,
      totalPaginas: 0,
    });
  });

  it("prioriza iniciar uma nova vistoria quando não há histórico", async () => {
    const user = userEvent.setup();
    render(<HomeScreen />);

    expect(await screen.findByRole("heading", { name: "Nenhuma vistoria ainda" })).toBeDefined();
    await user.click(screen.getByRole("button", { name: /Nova vistoria/i }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/imovel/novo"));
  });
});
