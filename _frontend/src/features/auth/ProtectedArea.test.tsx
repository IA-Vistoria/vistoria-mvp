import { act, render, screen, waitFor } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  SESSION_KEY,
  SESSION_EXPIRED_EVENT,
  setSession,
  getSession,
  type AuthSession,
} from "@/lib/auth";
import { ApiError, apiFetch } from "@/lib/api";
import { ProtectedArea } from "./ProtectedArea";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
}));

const clientSession: AuthSession = {
  token: "jwt",
  tipo: "Bearer",
  usuarioId: 1,
  nome: "Cliente",
  perfil: "ROLE_CLIENTE",
};

describe("ProtectedArea", () => {
  beforeEach(() => {
    replace.mockReset();
  });

  it("redireciona visitante antes de montar o conteúdo protegido", async () => {
    render(
      <ProtectedArea>
        <span>conteúdo protegido</span>
      </ProtectedArea>,
    );

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/login"));
    expect(screen.queryByText("conteúdo protegido")).toBeNull();
  });

  it("preserva uma sessão persistida durante a hidratação da página", async () => {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(clientSession));
    const container = document.createElement("div");
    container.innerHTML = renderToString(
      <ProtectedArea>
        <span>conteúdo protegido</span>
      </ProtectedArea>,
    );
    document.body.appendChild(container);

    let root!: ReturnType<typeof hydrateRoot>;
    await act(async () => {
      root = hydrateRoot(
        container,
        <ProtectedArea>
          <span>conteúdo protegido</span>
        </ProtectedArea>,
      );
    });

    expect(await screen.findByText("conteúdo protegido")).toBeDefined();
    expect(replace).not.toHaveBeenCalled();

    await act(async () => root.unmount());
    container.remove();
  });

  it("anuncia sessão expirada em aria-live e remove o conteúdo", async () => {
    setSession(clientSession);
    render(
      <ProtectedArea>
        <span>conteúdo protegido</span>
      </ProtectedArea>,
    );
    expect(await screen.findByText("conteúdo protegido")).toBeDefined();

    act(() => window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT)));

    expect(await screen.findByText("Sua sessão expirou. Entre novamente para continuar.")).toBeDefined();
    expect(screen.queryByText("conteúdo protegido")).toBeNull();
    expect(replace).toHaveBeenCalledWith("/login?motivo=sessao-expirada");
  });
  it("preserva o motivo de expiração após um 401 do cliente HTTP", async () => {
    setSession(clientSession);
    render(<ProtectedArea><span>conteúdo protegido</span></ProtectedArea>);
    expect(await screen.findByText("conteúdo protegido")).toBeDefined();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      type: "urn:vistoria:problem:unauthorized", title: "Não autenticado", status: 401,
      detail: "Autenticação necessária para acessar este recurso.",
    }), { status: 401, headers: { "Content-Type": "application/problem+json" } })));
    await act(async () => {
      await expect(apiFetch("/vistorias/minhas")).rejects.toBeInstanceOf(ApiError);
    });
    expect(getSession()).toBeNull();
    expect(screen.queryByText("conteúdo protegido")).toBeNull();
    expect(screen.getByText("Sua sessão expirou. Entre novamente para continuar.").getAttribute("aria-live")).toBe("assertive");
    expect(replace).toHaveBeenLastCalledWith("/login?motivo=sessao-expirada");
  });

});
