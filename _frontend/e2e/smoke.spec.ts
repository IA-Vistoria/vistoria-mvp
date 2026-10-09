import { expect, test } from "@playwright/test";

test.describe("stack E2E real", () => {
  test("arquivos visuais da V1 são entregues pela aplicação empacotada", async ({ request }) => {
    for (const asset of [
      "/v1/vistoria-logo-horizontal.svg",
      "/v1/vistoria-icone.svg",
      "/v1/rosto-ia-lente.svg",
    ]) {
      const response = await request.get(asset);
      expect(response.status(), asset).toBe(200);
      expect(response.headers()["content-type"], asset).toContain("image/svg+xml");
      expect(await response.text(), asset).toContain("<svg");
    }
  });

  test("proxy entrega frontend compilado e API mantém contrato sem interceptação", async ({ page, request }) => {
    const api = await request.get("/api/config");
    expect(api.status()).toBe(200);
    expect(api.headers()["content-type"]).toContain("application/json");

    await page.goto("/login");
    await expect(page.getByRole("heading", { name: /Vistoria com/i })).toBeVisible();
    await expect(page.getByLabel("E-mail")).toBeVisible();
    await expect(page.getByLabel("Senha")).toBeVisible();
  });

  test("login inválido exibe erro real da API", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("E-mail").fill(`inexistente-${Date.now()}@e2e.test`);
    await page.getByLabel("Senha").fill("senha-invalida-123");
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(page.locator(".form-alert[role=alert]")).toBeVisible();
    await expect(page.locator(".form-alert[role=alert]")).toHaveText("Credenciais inválidas");
  });
});
