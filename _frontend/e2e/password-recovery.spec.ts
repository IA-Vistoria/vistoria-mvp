import { expect, test, type APIRequestContext } from "@playwright/test";
import { readdir, readFile, unlink } from "node:fs/promises";
import { resolve } from "node:path";

const mailbox = resolve(process.cwd(), "../e2e-mailbox");
const isRecoveryMessage = (file: string) => file.startsWith("recovery-") && file.endsWith(".eml");

test.beforeEach(async () => {
  for (const file of (await readdir(mailbox)).filter(isRecoveryMessage)) {
    await unlink(resolve(mailbox, file));
  }
});

test("recuperação real recebe email local, redefine senha e rejeita a antiga", async ({ page, request }) => {
  const email = `recovery-${Date.now()}@vistoria.test`;
  const oldPassword = "Senha-e2e-123";
  const newPassword = "Senha-nova-123";
  await register(request, email, oldPassword);

  const recoveryUrl = await requestRecovery(request, email);
  await page.goto(recoveryUrl);
  await page.getByLabel("Nova senha").fill(newPassword);
  await page.getByRole("button", { name: "Salvar senha" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(oldPassword);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.locator(".form-alert")).toHaveText("Credenciais inválidas");
  await expect(page.getByRole("button", { name: "Entrar", exact: true })).toBeEnabled();

  await page.getByLabel("Senha").fill(newPassword);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("token inválido exibe erro neutro sem navegar", async ({ page }) => {
  await page.goto("/reset-password#token=token-inexistente");
  await page.getByLabel("Nova senha").fill("Senha-nova-123");
  await page.getByRole("button", { name: "Salvar senha" }).click();

  await expect(page.locator("p[role=alert]")).toHaveText(
    "Link inválido ou expirado. Solicite uma nova recuperação.",
  );
  await expect(page).toHaveURL(/\/reset-password#token=token-inexistente$/);
});

test("token reutilizado é rejeitado após o primeiro reset", async ({ page, request }) => {
  const email = `reuse-${Date.now()}@vistoria.test`;
  await register(request, email, "Senha-antiga-123");
  const recoveryUrl = await requestRecovery(request, email);

  await page.goto(recoveryUrl);
  await page.getByLabel("Nova senha").fill("Senha-primeira-123");
  await page.getByRole("button", { name: "Salvar senha" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.goto(recoveryUrl);
  await page.getByLabel("Nova senha").fill("Senha-segunda-123");
  await page.getByRole("button", { name: "Salvar senha" }).click();
  await expect(page.locator("p[role=alert]")).toHaveText(
    "Link inválido ou expirado. Solicite uma nova recuperação.",
  );
});

async function register(request: APIRequestContext, email: string, senha: string) {
  const response = await request.post("/api/auth/register", {
    data: { nome: "Recuperação E2E", email, senha },
  });
  expect(response.status()).toBe(201);
}

async function requestRecovery(
  request: APIRequestContext,
  email: string,
) {
  const response = await request.post("/api/auth/password-recovery-requests", { data: { email } });
  expect(response.status()).toBe(202);
  await expect.poll(async () => {
    const files = (await readdir(mailbox)).filter(isRecoveryMessage);
    return files.length ? readFile(resolve(mailbox, files[0]), "utf8") : "";
  }, { timeout: 10_000 }).not.toBe("");
  const files = (await readdir(mailbox)).filter(isRecoveryMessage);
  const message = await readFile(resolve(mailbox, files[0]), "utf8");
  const link = message.match(/https?:\/\/[^\s]+/)?.[0];
  expect(link).toBeTruthy();
  return link!;
}

test("reset sem token oferece novo link sem pedir senha", async ({ page }) => {
  await page.goto("/reset-password");
  await expect(page.getByRole("heading", { name: "Link inválido ou incompleto" })).toBeVisible();
  await expect(page.getByLabel("Nova senha")).toHaveCount(0);
  await page.getByRole("link", { name: "Solicitar novo link" }).click();
  await expect(page).toHaveURL(/\/recuperar-senha$/);
});
