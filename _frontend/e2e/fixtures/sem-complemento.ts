import type { Page } from "@playwright/test";

/**
 * Specs com sessão simulada mockam cada rota que a tela usa. Capacidade e lista de complementos são
 * consultadas pelas telas de captura, checklist e verificação: sem estas respostas elas iriam ao
 * backend real com um token falso, receberiam 401 e a sessão simulada expiraria.
 */
export async function semComplementoFotografico(page: Page) {
  await page.route(/\/api\/vistorias\/\d+\/capacidades$/, (route) => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify({ complementoFotografico: false }),
  }));
  await page.route(/\/api\/vistorias\/\d+\/complementos$/, (route) => route.fulfill({
    status: 200, contentType: "application/json", body: "[]",
  }));
}
