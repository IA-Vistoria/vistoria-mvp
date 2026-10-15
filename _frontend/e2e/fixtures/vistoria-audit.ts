import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { AuthSession } from "../../src/lib/auth";
import type { VistoriaResponse } from "../../src/features/vistoria/types";

export const FOTO_AUDIT = resolve(process.cwd(), "../docs/spec/vini/design/prototype/assets/evidencia-sala-visao-geral.png");

interface AuditClient {
  session: AuthSession;
  headers: Record<string, string>;
}

export async function criarClienteAudit(request: APIRequestContext): Promise<AuditClient> {
  const cadastro = await request.post("/api/auth/register", {
    data: { nome: "Cliente Auditoria", email: `jornada-${crypto.randomUUID()}@vistoria.test`, senha: "Senha-e2e-123" },
  });
  expect(cadastro.status()).toBe(201);
  const session: AuthSession = await cadastro.json();
  return { session, headers: { Authorization: `Bearer ${session.token}` } };
}

export async function criarVistoriaAudit(
  request: APIRequestContext, headers: Record<string, string>,
  ambientes = [{ tipo: "SALA", nome: "Sala" }], endereco = "Rua da Auditoria E2E, 14",
): Promise<VistoriaResponse> {
  const resposta = await request.post("/api/vistorias", {
    headers, data: { endereco, tipoImovel: "APARTAMENTO", ambientes },
  });
  expect(resposta.status()).toBe(201);
  return resposta.json();
}

export async function enviarFotoAudit(
  request: APIRequestContext, headers: Record<string, string>, vistoria: VistoriaResponse,
  ambienteId: number, categoria: "VISAO_GERAL" | "DETALHE" = "VISAO_GERAL", elementoAlvo?: string,
): Promise<VistoriaResponse> {
  const query = new URLSearchParams({ ambienteId: String(ambienteId), categoria });
  if (elementoAlvo) query.set("elementoAlvo", elementoAlvo);
  const resposta = await request.post(`/api/vistorias/${vistoria.id}/imagens?${query}`, {
    headers,
    multipart: { file: { name: "fixture-sala.png", mimeType: "image/png", buffer: await readFile(FOTO_AUDIT) } },
  });
  expect(resposta.status()).toBe(200);
  return resposta.json();
}

async function buscar(request: APIRequestContext, headers: Record<string, string>, id: number): Promise<VistoriaResponse> {
  const resposta = await request.get(`/api/vistorias/${id}`, { headers });
  expect(resposta.status()).toBe(200);
  return resposta.json();
}

async function submeter(request: APIRequestContext, headers: Record<string, string>, vistoria: VistoriaResponse, parcial = false) {
  const resposta = await request.post(`/api/vistorias/${vistoria.id}/submeter?permitirParcial=${parcial}`, { headers });
  expect(resposta.status()).toBe(202);
  await expect.poll(async () => (await buscar(request, headers, vistoria.id)).status, { timeout: 25_000 }).toBe("REVISAO_PENDENTE");
  return buscar(request, headers, vistoria.id);
}

async function registrarRespostas(request: APIRequestContext, headers: Record<string, string>, vistoria: VistoriaResponse, somentePrimeira = false) {
  const achados = (vistoria.analiseIa?.imagens ?? []).flatMap((foto) =>
    foto.achados.map((achado) => ({ imagemId: foto.imagemId, indiceAchado: achado.indice })),
  );
  expect(achados.length).toBeGreaterThan(0);
  for (const [index, achado] of (somentePrimeira ? achados.slice(0, 1) : achados).entries()) {
    const resposta = await request.put(`/api/vistorias/${vistoria.id}/revisao`, {
      headers,
      data: {
        ...achado, decisao: index === 0 ? "CONTEXTO_ADICIONAL" : "CONCORDO",
        contexto: index === 0 ? "Não consigo avaliar agora no local." : undefined,
      },
    });
    expect(resposta.status()).toBe(200);
  }
  return buscar(request, headers, vistoria.id);
}

export async function criarJornadaAudit(request: APIRequestContext) {
  const { session, headers } = await criarClienteAudit(request);
  const rascunho = await criarVistoriaAudit(request, headers);
  let parcial = await criarVistoriaAudit(request, headers, [
    { tipo: "SALA", nome: "Sala" }, { tipo: "COZINHA", nome: "Cozinha sem fotos" }, { tipo: "BANHEIRO", nome: "Banheiro sem fotos" },
  ], "Rua da Revisão E2E, 14");
  for (let i = 0; i < 4; i++) parcial = await enviarFotoAudit(request, headers, parcial, parcial.ambientes[0].id);
  parcial = await registrarRespostas(request, headers, await submeter(request, headers, parcial, true), true);
  let relatorio = await criarVistoriaAudit(request, headers, [{ tipo: "SALA", nome: "Sala" }, { tipo: "COZINHA", nome: "Cozinha" }], "Rua do PDF E2E, 14");
  for (const ambiente of relatorio.ambientes) {
    for (let i = 0; i < 4; i++) relatorio = await enviarFotoAudit(request, headers, relatorio, ambiente.id);
  }
  relatorio = await registrarRespostas(request, headers, await submeter(request, headers, relatorio));
  const formalizacao = await request.post(`/api/vistorias/${relatorio.id}/relatorio`, { headers });
  expect(formalizacao.status()).toBe(200);
  relatorio = await formalizacao.json();
  return { session, headers, rascunho, parcial, relatorio };
}

export async function entrarNaJornada(page: Page, session: AuthSession) {
  await page.goto("/login");
  await page.evaluate((value) => localStorage.setItem("vistoria.session", JSON.stringify(value)), session);
}

export { buscar as buscarVistoriaAudit, submeter as submeterAudit };

/** Vistoria em revisão com os pontos do provider mock (umidade e fissura) e uma foto insuficiente. */
export async function prepararRevisaoParaEsclarecer(request: APIRequestContext) {
  const { session, headers } = await criarClienteAudit(request);
  let vistoria = await criarVistoriaAudit(request, headers, [{ tipo: "SALA", nome: "Sala" }], "Rua do Esclarecimento E2E, 14");
  for (let i = 0; i < 4; i++) vistoria = await enviarFotoAudit(request, headers, vistoria, vistoria.ambientes[0].id);
  vistoria = await submeter(request, headers, vistoria, true);
  expect(vistoria.apontamentos?.length ?? 0).toBeGreaterThanOrEqual(2);
  return { session, headers, vistoria };
}

/** Responde o apontamento inteiro (todos os membros), citando a comparação atual quando existir. */
export async function responderApontamentoAudit(
  request: APIRequestContext, headers: Record<string, string>, vistoriaId: number,
  apontamento: NonNullable<VistoriaResponse["apontamentos"]>[number],
  decisao: "CONCORDO" | "CONTESTO", contexto?: string,
) {
  const resposta = await request.put(`/api/vistorias/${vistoriaId}/revisao/lote`, {
    headers,
    data: { membros: apontamento.membros, decisao, contexto, complementoId: apontamento.complementoAtualId ?? undefined },
  });
  expect(resposta.status()).toBe(200);
  return resposta.json() as Promise<VistoriaResponse>;
}
