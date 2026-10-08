import { expect, test, type APIRequestContext } from "@playwright/test";
import { createHmac } from "node:crypto";
import type { AuthSession } from "../src/lib/auth";

async function cadastrar(request: APIRequestContext, suffix: string | number = crypto.randomUUID()) {
  const email = `e2e-${suffix}@vistoria.test`;
  const senha = "Senha-e2e-123";
  const response = await request.post("/api/auth/register", {
    data: { nome: "Cliente E2E", email, senha },
  });
  expect(response.status()).toBe(201);
  return { email, senha, session: await response.json() as AuthSession };
}

function jwtExpirado(email: string, userId: number) {
  const cabecalho = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ sub: email, userId, role: "ROLE_CLIENTE", iat: 1, exp: 2 })).toString("base64url");
  const assinatura = createHmac("sha256", "e2e-only-secret-with-at-least-32-bytes-long")
    .update(`${cabecalho}.${payload}`).digest("base64url");
  return `${cabecalho}.${payload}.${assinatura}`;
}

test.describe("acesso e sessão", () => {
  test("cadastro segue para onboarding", async ({ page }) => {
    const email = `ui-${Date.now()}@vistoria.test`;
    await page.goto("/register");
    await page.getByLabel("Nome completo").fill("Cliente E2E");
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Senha").fill("Senha-e2e-123");
    await page.getByRole("button", { name: "Criar conta" }).click();
    await expect(page).toHaveURL(/\/onboarding$/);
    await page.getByRole("button", { name: "Pular" }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("login existente chega à home", async ({ page, request }) => {
    const user = await cadastrar(request);
    await page.goto("/login");
    await page.getByLabel("E-mail").fill(user.email);
    await page.getByLabel("Senha").fill(user.senha);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("credencial inválida mantém o usuário no login", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("E-mail").fill(`invalid-${Date.now()}@vistoria.test`);
    await page.getByLabel("Senha").fill("Senha-e2e-123");
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.locator(".form-alert[role=alert]")).toBeVisible();
    await expect(page.locator(".form-alert[role=alert]")).toHaveText("Credenciais inválidas");
  });

  test("sem sessão redireciona rota protegida", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("JWT assinado e expirado limpa sessão e mostra aviso", async ({ page, request }) => {
    const user = await cadastrar(request);
    const token = jwtExpirado(user.email, user.session.usuarioId);
    const negado = await request.get("/api/vistorias/minhas", { headers: { Authorization: `Bearer ${token}` } });
    expect(negado.status()).toBe(401);
    expect(negado.headers()["content-type"]).toContain("application/problem+json");
    await page.goto("/login");
    await page.evaluate((session) => localStorage.setItem("vistoria.session", JSON.stringify(session)), {
      ...user.session, token,
    });
    await page.goto("/");
    await expect(page).toHaveURL(/\/login\?motivo=sessao-expirada$/);
    await expect(page.locator(".form-alert[role=alert]")).toContainText("Sua sessão expirou");
    expect(await page.evaluate(() => localStorage.getItem("vistoria.session"))).toBeNull();
  });

  test("reload preserva sessão válida", async ({ page, request }) => {
    const user = await cadastrar(request);
    await page.goto("/login");
    await page.getByLabel("E-mail").fill(user.email);
    await page.getByLabel("Senha").fill(user.senha);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.reload();
    await expect(page).toHaveURL(/\/$/);
  });

  test("duas contas recebem identidades diferentes", async ({ request }) => {
    const first = await cadastrar(request, `${Date.now()}-a`);
    const second = await cadastrar(request, `${Date.now()}-b`);
    expect(first.session.usuarioId).not.toBe(second.session.usuarioId);
    expect(first.session.token).not.toBe(second.session.token);
    const criacao = await request.post("/api/vistorias", {
      headers: { Authorization: `Bearer ${first.session.token}` },
      data: { endereco: "Imóvel reservado da conta A", tipoImovel: "APARTAMENTO", ambientes: [{ tipo: "SALA", nome: "Sala" }] },
    });
    expect(criacao.status()).toBe(201);
    const vistoria = await criacao.json();
    const listaB = await request.get("/api/vistorias/minhas", {
      headers: { Authorization: `Bearer ${second.session.token}` },
    });
    expect(listaB.status()).toBe(200);
    expect((await listaB.json()).content).toEqual([]);
    const acessoB = await request.get(`/api/vistorias/${vistoria.id}`, {
      headers: { Authorization: `Bearer ${second.session.token}` },
    });
    expect(acessoB.status()).toBe(403);
    expect(await acessoB.text()).not.toContain("Imóvel reservado da conta A");
  });

  test("logout remove sessão e volta à tela de acesso", async ({ page, request }) => {
    const user = await cadastrar(request);
    await page.goto("/login");
    await page.getByLabel("E-mail").fill(user.email);
    await page.getByLabel("Senha").fill(user.senha);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.goto("/perfil");
    await page.getByRole("button", { name: "Sair da conta" }).click();
    await expect(page).toHaveURL(/\/login$/);
    expect(await page.evaluate(() => localStorage.getItem("vistoria.session"))).toBeNull();
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
  });
});
