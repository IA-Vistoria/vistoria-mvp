import { expect, test } from "@playwright/test";

async function cadastrar(request: any, suffix = Date.now()) {
  const email = `e2e-${suffix}@vistoria.test`;
  const senha = "Senha-e2e-123";
  const response = await request.post("/api/auth/register", {
    data: { nome: "Cliente E2E", email, senha, perfil: "ROLE_CLIENTE" },
  });
  expect(response.status()).toBe(201);
  return { email, senha, session: await response.json() };
}

test.describe("acesso e sessão", () => {
  test("cadastro segue para onboarding", async ({ page, request }) => {
    const email = `ui-${Date.now()}@vistoria.test`;
    await page.goto("/register");
    await page.getByLabel("Nome completo").fill("Cliente E2E");
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Senha").fill("Senha-e2e-123");
    await page.getByRole("button", { name: "Criar conta" }).click();
    await expect(page).toHaveURL(/\/onboarding$/);
  });

  test("login existente chega à home", async ({ page, request }) => {
    const user = await cadastrar(request);
    await page.goto("/login");
    await page.getByLabel("E-mail").fill(user.email);
    await page.getByLabel("Senha").fill(user.senha);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("credencial inválida mantém o usuário no login", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("E-mail").fill(`invalid-${Date.now()}@vistoria.test`);
    await page.getByLabel("Senha").fill("Senha-e2e-123");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("alert")).toBeVisible();
  });

  test("Google controlado não chama provedor real", async ({ request }) => {
    const response = await request.post("/api/auth/google", { data: { idToken: "token-de-teste" } });
    expect([400, 401, 403]).toContain(response.status());
  });

  test("sessão expirada redireciona rota protegida", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("reload preserva sessão válida", async ({ page, request }) => {
    const user = await cadastrar(request);
    await page.goto("/login");
    await page.getByLabel("E-mail").fill(user.email);
    await page.getByLabel("Senha").fill(user.senha);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.reload();
    await expect(page).toHaveURL(/\/$/);
  });

  test("duas contas recebem identidades diferentes", async ({ request }) => {
    const first = await cadastrar(request, `${Date.now()}-a`);
    const second = await cadastrar(request, `${Date.now()}-b`);
    expect(first.session.usuarioId).not.toBe(second.session.usuarioId);
    expect(first.session.token).not.toBe(second.session.token);
  });
});
