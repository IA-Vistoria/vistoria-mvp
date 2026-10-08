import { expect, test } from "@playwright/test";

test("login permanece utilizável em viewport móvel", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("button", { name: /Entrar|Criar conta/ }).first()).toBeVisible();
  const dimensions = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    viewport: window.innerWidth,
  }));
  expect(dimensions.width).toBeLessThanOrEqual(dimensions.viewport);
});
