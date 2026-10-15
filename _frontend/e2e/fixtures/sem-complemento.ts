import type { Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Specs com sessão simulada mockam cada rota que a tela usa. Capacidade e lista de complementos são
 * consultadas pelas telas de captura, checklist e verificação: sem estas respostas elas iriam ao
 * backend real com um token falso, receberiam 401 e a sessão simulada expiraria.
 * O mesmo vale para o catálogo de verificação (`/api/catalogo/verificacao`): é servido aqui com o playbook **real**
 * do backend, para que os specs simulados exercitem os textos de produção.
 */
export async function semComplementoFotografico(page: Page) {
  await page.route(/\/api\/vistorias\/\d+\/capacidades$/, (route) => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify({ complementoFotografico: false }),
  }));
  await page.route(/\/api\/vistorias\/\d+\/complementos$/, (route) => route.fulfill({
    status: 200, contentType: "application/json", body: "[]",
  }));
  const playbook = readFileSync(resolve(process.cwd(), "../_backend/src/main/resources/playbook/verificacao-v1.json"), "utf8");
  await page.route(/\/api\/catalogo\/verificacao$/, (route) => route.fulfill({
    status: 200, contentType: "application/json", body: playbook,
  }));
}
