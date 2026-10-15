import { createHash } from "node:crypto";
import { expect, test, type Response } from "@playwright/test";

test("carrega Inter (corpo) e Fraunces (títulos) originais e locais, com pesos e acentos em português", async ({ page }) => {
  const fonts: Response[] = [];
  page.on("response", (response) => {
    if (new URL(response.url()).pathname.endsWith(".woff2")) fonts.push(response);
  });
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: /Vistoria com/i })).toBeVisible();
  const typography = await page.evaluate(async () => {
    await document.fonts.ready;
    const style = getComputedStyle(document.body);
    const family = style.fontFamily.split(",")[0].trim().replace(/^['"]|['"]$/g, "");
    const weights = [];
    for (const weight of [400, 500, 600, 700, 800]) {
      const faces = await document.fonts.load(`${weight} 16px "${family}"`, "Vistória João ação çãé");
      weights.push({ weight, faces: faces.map((face) => ({
        family: face.family.replace(/^['"]|['"]$/g, ""), weight: face.weight,
        display: face.display, status: face.status,
      })) });
    }
    return { lang: document.documentElement.lang, optical: style.fontOpticalSizing, family, weights };
  });
  expect(typography.lang).toBe("pt-BR");
  expect(typography.optical).toBe("none");
  for (const { faces } of typography.weights) {
    expect(faces).toEqual([{ family: typography.family, weight: "400 800", display: "swap", status: "loaded" }]);
  }
  // Duas fontes, ambas locais e sem alteração: Inter (corpo) e Fraunces (títulos), hashes em fonts/README.md.
  expect(fonts).toHaveLength(2);
  const hashes = [];
  for (const font of fonts) {
    expect(new URL(font.url()).origin).toBe(new URL(page.url()).origin);
    expect(font.status()).toBe(200);
    const bytes = await font.body();
    expect(bytes.subarray(0, 4).toString()).toBe("wOF2");
    hashes.push(createHash("sha256").update(bytes).digest("hex"));
  }
  expect(hashes.sort()).toEqual([
    "693b77d4f32ee9b8bfc995589b5fad5e99adf2832738661f5402f9978429a8e3",
    "7234ed860a9cc83045413c4faee63c960a8f2d1917adcf728119307d56e0d783",
  ].sort());
});
