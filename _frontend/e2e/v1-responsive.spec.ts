import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1440, height: 900 },
] as const;

for (const viewport of VIEWPORTS) {
  test.describe(`conformidade V1 em ${viewport.name}`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test("rotas de entrada mantêm layout, tokens e alvos de ação", async ({ page }) => {
      for (const route of ["/login", "/register", "/recuperar-senha", "/reset-password"]) {
        await page.goto(route);

        await expect(page.locator("h1")).toBeVisible();
        await expect.poll(async () => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);

        const medidas = await page.evaluate(() => {
          const main = document.querySelector("main");
          const primary = document.querySelector(".button--primary");
          return {
            background: getComputedStyle(main ?? document.body).backgroundColor,
            color: getComputedStyle(document.body).color,
            primaryHeight: primary ? Math.round(primary.getBoundingClientRect().height) : null,
          };
        });

        expect(medidas.background).toBe("rgb(245, 245, 242)");
        expect(medidas.color).toBe("rgb(20, 33, 31)");
        expect(medidas.primaryHeight).toBeGreaterThanOrEqual(44);
      }
    });
  });
}
