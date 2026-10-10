import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError, apiFetch, fetchEvidenceBlob } from "./api";
import {
  SESSION_EXPIRED_EVENT,
  getSession,
  setSession,
  type AuthSession,
} from "./auth";

const session: AuthSession = {
  token: "jwt-cliente",
  tipo: "Bearer",
  usuarioId: 1,
  nome: "Cliente",
  perfil: "ROLE_CLIENTE",
};

describe("cliente HTTP", () => {
  beforeEach(() => {
    setSession(session);
  });

  it("não define Content-Type JSON para FormData", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: 1 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const body = new FormData();
    body.append("file", new File(["image"], "room.jpg", { type: "image/jpeg" }));

    await apiFetch("/vistorias/1/imagens", { method: "POST", body });

    const request = fetchMock.mock.calls[0][1] as RequestInit;
    expect(new Headers(request.headers).has("Content-Type")).toBe(false);
  });

  it("preserva todos os campos RFC 9457 em resposta 422", async () => {
    const problem = {
      type: "urn:vistoria:problem:validation-error",
      title: "Dados inválidos",
      status: 422,
      detail: "Um ou mais campos estão inválidos.",
      instance: "/api/vistorias",
      errors: [{ pointer: "#/endereco", message: "obrigatório" }],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(problem), {
          status: 422,
          headers: { "Content-Type": "application/problem+json" },
        }),
      ),
    );

    const error = await apiFetch("/vistorias", { method: "POST", body: "{}" }).catch(
      (reason: unknown) => reason,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).problem).toEqual(problem);
  });

  it("gera mensagem segura quando 502 não contém JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("detalhe interno do proxy", { status: 502 })),
    );

    const error = await apiFetch("/vistorias").catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as Error).message).toBe("Não foi possível concluir a solicitação.");
    expect((error as Error).message).not.toContain("proxy");
  });

  it("limpa a sessão e emite evento em 401 autenticado", async () => {
    const listener = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, listener);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 401 })));

    await expect(apiFetch("/vistorias/minhas")).rejects.toBeInstanceOf(ApiError);

    expect(getSession()).toBeNull();
    expect(listener).toHaveBeenCalledOnce();
  });

  it("não limpa nem emite expiração para 401 de login", async () => {
    const listener = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, listener);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 401 })));

    await expect(apiFetch("/auth/login", { method: "POST", auth: false })).rejects.toBeInstanceOf(
      ApiError,
    );

    expect(getSession()).toEqual(session);
    expect(listener).not.toHaveBeenCalled();
  });

  it("devolve blob autenticado com Bearer", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(new Uint8Array([1, 2, 3]), {
        status: 200,
        headers: { "Content-Type": "image/jpeg" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const blob = await fetchEvidenceBlob("/api/vistorias/10/imagens/20/conteudo");

    expect(blob).toBeInstanceOf(Blob);
    expect(blob.type).toBe("image/jpeg");
    const request = fetchMock.mock.calls[0][1] as RequestInit;
    expect(new Headers(request.headers).get("Authorization")).toBe("Bearer jwt-cliente");
  });

  it("aborta requisição após timeout configurado com mensagem amigável", async () => {
    vi.useFakeTimers();
    try {
      const fetchMock = vi.fn().mockImplementation((_url, init?: RequestInit) => {
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const err = new DOMException("The operation was aborted due to timeout", "TimeoutError");
            reject(err);
          });
        });
      });
      vi.stubGlobal("fetch", fetchMock);

      const promise = apiFetch("/vistorias", { timeoutMs: 1000 });
      const errorPromise = promise.catch((reason: unknown) => reason);
      await vi.advanceTimersByTimeAsync(1005);

      const error = await errorPromise;
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).problem.status).toBe(504);
      expect((error as ApiError).problem.detail).toContain("conexão");
    } finally {
      vi.useRealTimers();
    }
  });
});

// QA-07: o mesmo contrato precisa funcionar atrás do proxy e em API absoluta.
describe.each([
  { base: "/api", prefix: "/api" },
  { base: "https://api.example.test/api", prefix: "https://api.example.test/api" },
])("resolução de endpoint com base $base", ({ base, prefix }) => {
  it.each(["/vistorias/1", "/api/vistorias/1"])("preserva o caminho %s e Bearer", async (endpoint) => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", base);
    vi.resetModules();
    const client = await import("./api");
    const fetchMock = vi.fn().mockResolvedValue(new Response('{"id":1}', { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    setSession(session);

    expect(await client.apiFetch(endpoint)).toEqual({ id: 1 });
    expect(fetchMock.mock.calls[0][0]).toBe(`${prefix}/vistorias/1`);
    expect(new Headers(fetchMock.mock.calls[0][1].headers).get("Authorization")).toBe("Bearer jwt-cliente");
    vi.unstubAllEnvs();
  });

  it("envia FormData sem duplicar prefixo nem impor Content-Type", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", base);
    vi.resetModules();
    const client = await import("./api");
    const body = new FormData();
    body.append("file", new File(["foto"], "foto.jpg", { type: "image/jpeg" }));
    const fetchMock = vi.fn().mockResolvedValue(new Response('{"id":1}', { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    setSession(session);

    await client.apiFetch("/api/vistorias/1/imagens", { method: "POST", body });

    expect(fetchMock.mock.calls[0][0]).toBe(`${prefix}/vistorias/1/imagens`);
    expect(fetchMock.mock.calls[0][1].body).toBe(body);
    expect(new Headers(fetchMock.mock.calls[0][1].headers).has("Content-Type")).toBe(false);
    vi.unstubAllEnvs();
  });

  it("recupera blob com tipo e tamanho dos bytes originais", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", base);
    vi.resetModules();
    const client = await import("./api");
    const fetchMock = vi.fn().mockResolvedValue(new Response(new Uint8Array([1, 2, 3]), {
      status: 200, headers: { "Content-Type": "image/jpeg" },
    }));
    vi.stubGlobal("fetch", fetchMock);
    setSession(session);

    const blob = await client.fetchEvidenceBlob("/api/vistorias/1/imagens/2/conteudo");

    expect(fetchMock.mock.calls[0][0]).toBe(`${prefix}/vistorias/1/imagens/2/conteudo`);
    expect(blob.type).toBe("image/jpeg");
    expect(blob.size).toBe(3);
    expect(new Headers(fetchMock.mock.calls[0][1].headers).get("Authorization")).toBe("Bearer jwt-cliente");
    vi.unstubAllEnvs();
  });
});
