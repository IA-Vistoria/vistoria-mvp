import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { AuthSession } from "../src/lib/auth";
import type { VistoriaResponse } from "../src/features/vistoria/types";
import { criarJornadaAudit } from "./fixtures/vistoria-audit";

const foto = resolve(process.cwd(), "../docs/spec/vini/design/prototype/assets/evidencia-sala-visao-geral.png");

async function preparar(request: APIRequestContext, nomes = ["Sala"]) {
  const email = `relatorio-${crypto.randomUUID()}@vistoria.test`;
  const cadastro = await request.post("/api/auth/register", {
    data: { nome: "Cliente Relatório", email, senha: "Senha-e2e-123" },
  });
  expect(cadastro.status()).toBe(201);
  const session = await cadastro.json() as AuthSession;
  const headers = { Authorization: `Bearer ${session.token}` };
  const tipos = ["SALA", "COZINHA", "BANHEIRO"];
  const criacao = await request.post("/api/vistorias", {
    headers,
    data: {
      endereco: "Rua do relatório, 123",
      tipoImovel: "APARTAMENTO",
      ambientes: nomes.map((nome, i) => ({ tipo: tipos[i], nome })),
    },
  });
  expect(criacao.status()).toBe(201);
  return { session, headers, vistoria: await criacao.json() as VistoriaResponse };
}

async function enviar(request: APIRequestContext, id: number, ambienteId: number, headers: Record<string, string>) {
  const resposta = await request.post(`/api/vistorias/${id}/imagens?ambienteId=${ambienteId}&categoria=VISAO_GERAL`, {
    headers,
    multipart: { file: { name: "ambiente.png", mimeType: "image/png", buffer: await readFile(foto) } },
  });
  expect(resposta.status()).toBe(200);
  return await resposta.json() as VistoriaResponse;
}

async function enviarComAchado(request: APIRequestContext, id: number, ambienteId: number, headers: Record<string, string>) {
  let atual: VistoriaResponse | null = null;
  for (let tentativa = 0; tentativa < 4; tentativa++) {
    atual = await enviar(request, id, ambienteId, headers);
  }
  return atual!;
}

async function buscar(request: APIRequestContext, id: number, headers: Record<string, string>) {
  const resposta = await request.get(`/api/vistorias/${id}`, { headers });
  expect(resposta.status()).toBe(200);
  return await resposta.json() as VistoriaResponse;
}

async function aguardarEstado(request: APIRequestContext, id: number, headers: Record<string, string>, estado: string) {
  return expect.poll(async () => (await buscar(request, id, headers)).status, { timeout: 20_000 }).toBe(estado);
}

async function sessaoNoNavegador(page: Page, session: unknown) {
  await page.goto("/login");
  await page.evaluate((value) => localStorage.setItem("vistoria.session", JSON.stringify(value)), session);
}

test("análise completa persiste achado ligado à foto", async ({ request, page }) => {
  const { session, headers, vistoria } = await preparar(request);
  const enviada = await enviarComAchado(request, vistoria.id, vistoria.ambientes[0].id, headers);
  await sessaoNoNavegador(page, session);
  await page.goto(`/imovel/${vistoria.id}/ambientes`);
  await page.getByRole("button", { name: "Gerar meu checklist" }).click();
  await expect(page).toHaveURL(new RegExp(`/imovel/${vistoria.id}/checklist$`), { timeout: 20_000 });
  await aguardarEstado(request, vistoria.id, headers, "REVISAO_PENDENTE");
  const final = await buscar(request, vistoria.id, headers);
  expect(final.analiseIa!.execucao!.provider).toBe("mock");
  expect(final.analiseIa!.imagens.map((img) => img.imagemId).sort()).toEqual(enviada.imagens.map((img) => img.id).sort());
  expect(final.analiseIa!.imagens.some((img) => img.achados.length > 0)).toBe(true);
});

test("submissão parcial mantém ambiente sem foto e mostra pendência", async ({ request, page }) => {
  const { session, headers, vistoria } = await preparar(request, ["Sala", "Cozinha"]);
  await enviar(request, vistoria.id, vistoria.ambientes[0].id, headers);
  const semPermissao = await request.post(`/api/vistorias/${vistoria.id}/submeter`, { headers });
  expect(semPermissao.status()).toBe(422);
  expect((await semPermissao.json()).ambientesAusentes).toEqual(["Cozinha"]);
  const parcial = await request.post(`/api/vistorias/${vistoria.id}/submeter?permitirParcial=true`, { headers });
  expect(parcial.status()).toBe(202);
  await aguardarEstado(request, vistoria.id, headers, "REVISAO_PENDENTE");
  await sessaoNoNavegador(page, session);
  await page.goto(`/imovel/${vistoria.id}/checklist`);
  await expect(page.getByText("Cozinha ficou sem foto nesta vistoria")).toBeVisible();
  await page.getByRole("button", { name: "Fotografar ambientes pendentes" }).click();
  await expect(page).toHaveURL(new RegExp(`/imovel/${vistoria.id}/ambientes$`));
  const reaberta = await buscar(request, vistoria.id, headers);
  expect(reaberta.status).toBe("EM_RASCUNHO");
  expect(reaberta.imagens).toHaveLength(1);
});

test("manifestação de concordância fica separada da análise", async ({ request }) => {
  const { headers, vistoria } = await preparar(request);
  await enviarComAchado(request, vistoria.id, vistoria.ambientes[0].id, headers);
  await request.post(`/api/vistorias/${vistoria.id}/submeter`, { headers });
  await aguardarEstado(request, vistoria.id, headers, "REVISAO_PENDENTE");
  const antes = await buscar(request, vistoria.id, headers);
  const achado = antes.analiseIa!.imagens.find((img) => img.achados.length > 0)!;
  expect(achado).toBeTruthy();
  const revisao = await request.put(`/api/vistorias/${vistoria.id}/revisao`, {
    headers,
    data: { imagemId: achado.imagemId, indiceAchado: achado.achados[0].indice, decisao: "CONCORDO" },
  });
  expect(revisao.status()).toBe(200);
  const depois = await buscar(request, vistoria.id, headers);
  expect(depois.manifestacoes[0].decisao).toBe("CONCORDO");
  expect(depois.analiseIa!.imagens).toEqual(antes.analiseIa!.imagens);
});

test("contestação e contexto adicional exigem texto e ficam persistidos", async ({ request }) => {
  const { headers, vistoria } = await preparar(request, ["Sala", "Cozinha"]);
  for (const ambiente of vistoria.ambientes) await enviarComAchado(request, vistoria.id, ambiente.id, headers);
  await request.post(`/api/vistorias/${vistoria.id}/submeter`, { headers });
  await aguardarEstado(request, vistoria.id, headers, "REVISAO_PENDENTE");
  const analise = (await buscar(request, vistoria.id, headers)).analiseIa!;
  const achados = analise.imagens.filter((img) => img.achados.length > 0);
  expect(achados.length).toBeGreaterThanOrEqual(2);
  const vazio = await request.put(`/api/vistorias/${vistoria.id}/revisao`, {
    headers,
    data: { imagemId: achados[0].imagemId, indiceAchado: 0, decisao: "CONTESTO" },
  });
  expect(vazio.status()).toBe(422);
  for (const [i, decisao] of ["CONTESTO", "CONTEXTO_ADICIONAL"].entries()) {
    const resposta = await request.put(`/api/vistorias/${vistoria.id}/revisao`, {
      headers,
      data: { imagemId: achados[i].imagemId, indiceAchado: 0, decisao, contexto: `Contexto ${i}` },
    });
    expect(resposta.status()).toBe(200);
  }
  const final = await buscar(request, vistoria.id, headers);
  expect(final.manifestacoes.map((item) => item.decisao)).toEqual(["CONTESTO", "CONTEXTO_ADICIONAL"]);
  expect(final.manifestacoes.map((item) => item.contexto)).toEqual(["Contexto 0", "Contexto 1"]);
});

test("reabertura preserva análise e manifestações mas limpa pré-laudo", async ({ request }) => {
  const { headers, vistoria } = await preparar(request);
  const enviada = await enviarComAchado(request, vistoria.id, vistoria.ambientes[0].id, headers);
  await request.post(`/api/vistorias/${vistoria.id}/submeter`, { headers });
  await aguardarEstado(request, vistoria.id, headers, "REVISAO_PENDENTE");
  const antes = await buscar(request, vistoria.id, headers);
  const achado = antes.analiseIa!.imagens.find((img) => img.achados.length > 0)!;
  await request.put(`/api/vistorias/${vistoria.id}/revisao`, {
    headers,
    data: { imagemId: achado.imagemId, indiceAchado: 0, decisao: "CONCORDO" },
  });
  const reaberta = await request.post(`/api/vistorias/${vistoria.id}/reabrir`, { headers });
  expect(reaberta.status()).toBe(200);
  const final = await buscar(request, vistoria.id, headers);
  expect(final.status).toBe("EM_RASCUNHO");
  expect(final.analiseIa).toBeNull();
  expect(final.manifestacoes).toHaveLength(1);
  expect(final.manifestacoes[0].decisao).toBe("CONCORDO");
  expect(final.imagens.map((img) => img.id)).toEqual(enviada.imagens.map((img) => img.id));
  const conteudo = await request.get(`/api/vistorias/${vistoria.id}/imagens/${enviada.imagens[0].id}/conteudo`, { headers });
  expect(conteudo.status()).toBe(200);
  expect((await conteudo.body()).length).toBe((await readFile(foto)).length);
});

test("formalização muda estado persistido e PDF tem assinatura e conteúdo", async ({ request, page }) => {
  const { session, headers, vistoria } = await preparar(request);
  await enviar(request, vistoria.id, vistoria.ambientes[0].id, headers);
  await request.post(`/api/vistorias/${vistoria.id}/submeter`, { headers });
  await aguardarEstado(request, vistoria.id, headers, "REVISAO_PENDENTE");
  const antes = await buscar(request, vistoria.id, headers);
  for (const imagem of antes.analiseIa?.imagens ?? []) {
    for (const achado of imagem.achados) {
      const revisao = await request.put(`/api/vistorias/${vistoria.id}/revisao`, {
        headers,
        data: { imagemId: imagem.imagemId, indiceAchado: achado.indice, decisao: "CONCORDO" },
      });
      expect(revisao.status()).toBe(200);
    }
  }
  await sessaoNoNavegador(page, session);
  await page.goto(`/imovel/${vistoria.id}/checklist`);
  await page.getByRole("button", { name: "Finalizar vistoria" }).click();
  await confirmarFinalizacao(page);
  await expect(page).toHaveURL(new RegExp(`/imovel/${vistoria.id}/relatorio$`));
  await expect(page.getByRole("button", { name: "Preparar envio" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Baixar PDF/ }).first()).toBeVisible();
  // U03: excluir fica em "Mais opções"; datas com significados distintos.
  await expect(page.getByRole("button", { name: "Excluir vistoria" })).toHaveCount(0);
  await page.getByRole("button", { name: "Mais opções" }).click();
  await expect(page.getByRole("button", { name: "Excluir vistoria" })).toBeVisible();
  await expect(page.getByText(/Relatório formalizado em \d{2}\/\d{2}\/\d{4}/)).toBeVisible();
  expect((await buscar(request, vistoria.id, headers)).status).toBe("RELATORIO_DISPONIVEL");
  const pdf = await request.get(`/api/vistorias/${vistoria.id}/relatorio/pdf`, { headers });
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toContain("application/pdf");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
  expect((await pdf.body()).length).toBeGreaterThan(1000);
});

test("sessão inválida não formaliza relatório", async ({ request }) => {
  const { headers, vistoria } = await preparar(request);
  await enviar(request, vistoria.id, vistoria.ambientes[0].id, headers);
  await request.post(`/api/vistorias/${vistoria.id}/submeter`, { headers });
  await aguardarEstado(request, vistoria.id, headers, "REVISAO_PENDENTE");
  const negado = await request.post(`/api/vistorias/${vistoria.id}/relatorio`, {
    headers: { Authorization: "Bearer token-expirado-ou-invalido" },
  });
  expect(negado.status()).toBe(401);
  expect((await buscar(request, vistoria.id, headers)).status).toBe("REVISAO_PENDENTE");
});

test("verificação guiada registra resposta real pelo navegador", async ({ request, page }) => {
  const { session, headers, vistoria } = await preparar(request);
  await enviarComAchado(request, vistoria.id, vistoria.ambientes[0].id, headers);
  await request.post(`/api/vistorias/${vistoria.id}/submeter`, { headers });
  await aguardarEstado(request, vistoria.id, headers, "REVISAO_PENDENTE");
  await sessaoNoNavegador(page, session);
  await page.goto(`/imovel/${vistoria.id}/verificacao`);
  await page.getByRole("button", { name: /^(Está úmida|Confirmo, está assim|Confirmo)$/ }).click();
  await expect.poll(async () => (await buscar(request, vistoria.id, headers)).manifestacoes.length).toBe(1);
  expect((await buscar(request, vistoria.id, headers)).manifestacoes[0].decisao).toBe("CONCORDO");
});

test("verificação guiada permite contestar e acrescentar contexto", async ({ request, page }) => {
  const { session, headers, vistoria } = await preparar(request);
  await enviarComAchado(request, vistoria.id, vistoria.ambientes[0].id, headers);
  await request.post(`/api/vistorias/${vistoria.id}/submeter`, { headers });
  await aguardarEstado(request, vistoria.id, headers, "REVISAO_PENDENTE");
  await sessaoNoNavegador(page, session);
  await page.goto(`/imovel/${vistoria.id}/verificacao`);
  await page.getByRole("button", { name: /^(Não é mancha|É só marca ou sujeira|Contestar)$/ }).click();
  await expect.poll(async () => (await buscar(request, vistoria.id, headers)).manifestacoes.length).toBe(1);
  await page.getByRole("button", { name: /^(Outra observação|Mais contexto)$/ }).click();
  await page.getByPlaceholder(/O que você quer acrescentar/).fill("O revestimento foi trocado ontem.");
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect.poll(async () => (await buscar(request, vistoria.id, headers)).manifestacoes.length).toBe(2);
  const final = await buscar(request, vistoria.id, headers);
  const contestacao = final.manifestacoes.find((item) => item.decisao === "CONTESTO");
  const contextoAdicional = final.manifestacoes.find((item) => item.decisao === "CONTEXTO_ADICIONAL");
  expect(contestacao).toBeDefined();
  expect(contextoAdicional).toBeDefined();
  expect(contestacao?.contexto).toMatch(/^(Não é uma mancha|É só uma marca ou sujeira, não uma fissura)\.$/);
  expect(contextoAdicional?.contexto).toBe("O revestimento foi trocado ontem.");
});

test("verificação guiada aceita contestação personalizada sem abrir chat livre", async ({ request, page }) => {
  const { session, headers, vistoria } = await preparar(request);
  await enviarComAchado(request, vistoria.id, vistoria.ambientes[0].id, headers);
  await request.post(`/api/vistorias/${vistoria.id}/submeter`, { headers });
  await aguardarEstado(request, vistoria.id, headers, "REVISAO_PENDENTE");
  await sessaoNoNavegador(page, session);
  await page.goto(`/imovel/${vistoria.id}/verificacao`);
  await page.getByRole("button", { name: "Contestar com motivo" }).click();
  await page.getByPlaceholder(/O que você quer acrescentar/).fill("A marca é apenas sombra da janela.");
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect.poll(async () => (await buscar(request, vistoria.id, headers)).manifestacoes.length).toBe(1);
  const resposta = (await buscar(request, vistoria.id, headers)).manifestacoes[0];
  expect(resposta.decisao).toBe("CONTESTO");
  expect(resposta.contexto).toBe("A marca é apenas sombra da janela.");
  await expect(page.locator("textarea")).toHaveCount(0);
});

test("falha na formalização não abre tela de relatório como sucesso", async ({ request, page }) => {
  const { session, headers, vistoria } = await preparar(request);
  await enviarComAchado(request, vistoria.id, vistoria.ambientes[0].id, headers);
  await request.post(`/api/vistorias/${vistoria.id}/submeter`, { headers });
  await aguardarEstado(request, vistoria.id, headers, "REVISAO_PENDENTE");
  await sessaoNoNavegador(page, session);
  await page.goto(`/imovel/${vistoria.id}/verificacao`);
  const achados = (await buscar(request, vistoria.id, headers)).analiseIa!.imagens.flatMap((img) => img.achados);
  for (let indice = 0; indice < achados.length; indice++) {
    await page.getByRole("button", { name: /^(Está úmida|Confirmo, está assim|Confirmo)$/ }).click();
    await expect.poll(async () => (await buscar(request, vistoria.id, headers)).manifestacoes.length).toBe(indice + 1);
  }
  await expect(page).toHaveURL(new RegExp(`/imovel/${vistoria.id}/checklist$`));
  await expect(page.getByRole("button", { name: "Finalizar vistoria" })).toBeVisible();
  const reaberta = await request.post(`/api/vistorias/${vistoria.id}/reabrir`, { headers });
  expect(reaberta.status()).toBe(200);
  await page.getByRole("button", { name: "Finalizar vistoria" }).click();
  await confirmarFinalizacao(page);
  await expect(page.locator(".form-alert[role=alert]")).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/imovel/${vistoria.id}/checklist$`));
  expect((await buscar(request, vistoria.id, headers)).status).toBe("EM_RASCUNHO");
});

// Formalizar passa pela revisão final; parcial exige marcar a ciência (T09).
async function confirmarFinalizacao(page: Page) {
  const dialog = page.getByRole("dialog", { name: "Revisar antes de finalizar" });
  await expect(dialog).toBeVisible();
  const ciente = dialog.getByRole("checkbox");
  if (await ciente.count()) await ciente.check();
  await dialog.getByRole("button", { name: /^(Finalizar vistoria|Gerar relatório parcial)$/ }).click();
}

test("preparar envio mostra prévia editável e baixa o PDF sem alegar entrega", async ({ page, request }) => {
  const { session, headers, relatorio } = await criarJornadaAudit(request);
  await sessaoNoNavegador(page, session);
  await page.goto(`/imovel/${relatorio.id}/relatorio`);
  await page.getByRole("button", { name: "Preparar envio" }).click();
  const dialog = page.getByRole("dialog", { name: "Preparar envio" });
  await expect(dialog).toContainText("O app não envia mensagens nem confirma o recebimento.");
  const campo = dialog.getByLabel("Mensagem para a construtora");
  await expect(campo).toHaveValue(/^Olá! Segue em anexo/);
  await expect(campo).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(dialog.getByRole("button", { name: "Fechar", exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(campo).toBeFocused();
  await campo.fill("Mensagem revisada por mim.");
  const download = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Baixar PDF" }).click();
  expect((await download).suggestedFilename()).toBe(`vistoria-${relatorio.id}.pdf`);
  await expect(dialog.getByRole("status")).toHaveText("Download do PDF iniciado. Confira a pasta de downloads.");
  await expect(dialog).not.toContainText(/foi enviad|recebid/);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Preparar envio", exact: true })).toBeFocused();
  expect((await (await request.get(`/api/vistorias/${relatorio.id}`, { headers })).json()).status).toBe("RELATORIO_DISPONIVEL");
});
