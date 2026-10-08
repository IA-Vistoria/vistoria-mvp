import { expect, test } from "@playwright/test";

test.use({ baseURL: process.env.E2E_GOOGLE_BASE_URL ?? "http://127.0.0.1:8182" });

test("Google controlado cria conta, emite JWT real e permite novo login", async ({ page, request }) => {
  const email = `google-${crypto.randomUUID()}@vistoria.test`;
  await page.route("https://accounts.google.com/gsi/client", async (route) => {
    await route.fulfill({
      contentType: "application/javascript",
      body: `window.google={accounts:{id:{initialize:function(config){window.googleCallback=config.callback},renderButton:function(parent){const button=document.createElement('button');button.textContent='Google E2E';button.onclick=function(){window.googleCallback({credential:'e2e-google:${email}'})};parent.appendChild(button)}}}};`,
    });
  });
  await page.goto("/login");
  await page.getByRole("button", { name: "Google E2E" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  const session = await page.evaluate(() => JSON.parse(localStorage.getItem("vistoria.session") ?? "null"));
  expect(session.nome).toBe("Cliente Google E2E");
  expect(session.perfil).toBe("ROLE_CLIENTE");
  const protegida = await request.get("/api/vistorias/minhas", {
    headers: { Authorization: `Bearer ${session.token}` },
  });
  expect(protegida.status()).toBe(200);
  await page.goto("/login");
  await page.getByRole("button", { name: "Google E2E" }).click();
  await expect(page).toHaveURL(/\/$/);
  const repetida = await page.evaluate(() => JSON.parse(localStorage.getItem("vistoria.session") ?? "null"));
  expect(repetida.usuarioId).toBe(session.usuarioId);
});

test("token Google inválido retorna 401 RFC 9457", async ({ request }) => {
  const resposta = await request.post("/api/auth/google", { data: { idToken: "token-invalido" } });
  expect(resposta.status()).toBe(401);
  expect(resposta.headers()["content-type"]).toContain("application/problem+json");
  expect((await resposta.json()).detail).toBe("Token do Google inválido ou expirado");
});

test("Google com email LOCAL mostra conflito e não cria sessão", async ({ page, request }) => {
  const email = `local-google-${crypto.randomUUID()}@vistoria.test`;
  const registration = await request.post("/api/auth/register", {
    data: { nome: "Conta local", email, senha: "SenhaLocal123!" },
  });
  expect(registration.status()).toBe(201);
  await page.route("https://accounts.google.com/gsi/client", async (route) => {
    await route.fulfill({
      contentType: "application/javascript",
      body: `window.google={accounts:{id:{initialize:function(config){window.googleCallback=config.callback},renderButton:function(parent){const button=document.createElement('button');button.textContent='Google E2E';button.onclick=function(){window.googleCallback({credential:'e2e-google:${email}'})};parent.appendChild(button)}}}};`,
    });
  });
  await page.goto("/login");
  const googleResponse = page.waitForResponse((response) =>
    response.url().endsWith("/api/auth/google") && response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Google E2E" }).click();
  const response = await googleResponse;
  expect(response.status()).toBe(409);
  expect(response.headers()["content-type"]).toContain("application/problem+json");
  expect(await response.json()).not.toHaveProperty("token");
  await expect(page.getByRole("alert").filter({ hasText: "E-mail já cadastrado com senha." })).toContainText(
    "E-mail já cadastrado com senha. Entre com sua senha ou recupere o acesso.",
  );
  await expect(page).toHaveURL(/\/login$/);
  expect(await page.evaluate(() => localStorage.getItem("vistoria.session"))).toBeNull();
  const protectedResponse = await request.get("/api/vistorias/minhas");
  expect(protectedResponse.status()).toBe(401);
});
