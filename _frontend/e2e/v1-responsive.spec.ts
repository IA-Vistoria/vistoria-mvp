import { expect, test } from "@playwright/test";
import type { AuthSession } from "../src/lib/auth";
import { criarClienteAudit, criarVistoriaAudit, entrarNaJornada, enviarFotoAudit } from "./fixtures/vistoria-audit";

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

test.describe("reflow e alvos de toque da jornada autenticada (T06)", () => {
  test.use({ viewport: { width: 360, height: 640 } });

  async function entrarComEmailLongo(page: import("@playwright/test").Page, request: import("@playwright/test").APIRequestContext) {
    const email = `cliente.com.email.bem.longo.para.reflow.${crypto.randomUUID().slice(0, 8)}@vistoria-exemplo.test`;
    const cadastro = await request.post("/api/auth/register", {
      data: { nome: "Maria Aparecida dos Santos Albuquerque", email, senha: "Senha-e2e-123" },
    });
    expect(cadastro.status()).toBe(201);
    const session: AuthSession = await cadastro.json();
    await entrarNaJornada(page, session);
    return { session, headers: { Authorization: `Bearer ${session.token}` } };
  }

  async function semRolagemHorizontal(page: import("@playwright/test").Page) {
    await expect.poll(async () => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  }

  test("perfil com e-mail longo mantém nome e ação de editar dentro do cartão", async ({ page, request }) => {
    await entrarComEmailLongo(page, request);
    await page.goto("/perfil");
    const editar = page.getByRole("button", { name: "Editar nome" });
    await expect(editar).toBeVisible();
    await semRolagemHorizontal(page);
    const medidas = await page.evaluate(() => {
      const card = document.querySelector(".profile-card")!.getBoundingClientRect();
      const botao = [...document.querySelectorAll("button")].find((b) => b.textContent?.includes("Editar nome"))!.getBoundingClientRect();
      const nome = document.querySelector(".profile-card__identity strong")!.getBoundingClientRect();
      return { cardRight: card.right, botaoRight: botao.right, botaoLeft: botao.left, nomeWidth: nome.width };
    });
    expect(medidas.botaoRight).toBeLessThanOrEqual(medidas.cardRight);
    expect(medidas.nomeWidth).toBeGreaterThanOrEqual(120);
  });

  test("ajuda mantém o botão do tutorial dentro da viewport", async ({ page, request }) => {
    await entrarComEmailLongo(page, request);
    await page.goto("/ajuda");
    const tutorial = page.getByRole("button", { name: "Rever a introdução" });
    await tutorial.scrollIntoViewIfNeeded();
    await semRolagemHorizontal(page);
    const medidas = await tutorial.evaluate((botao) => {
      const card = botao.closest(".card")!;
      const corpo = botao.closest(".screen__body")!;
      const texto = card.querySelector("strong")!.parentElement!;
      return {
        botaoRight: botao.getBoundingClientRect().right,
        cardRight: card.getBoundingClientRect().right,
        textoWidth: texto.getBoundingClientRect().width,
        corpoTransborda: corpo.scrollWidth > corpo.clientWidth,
      };
    });
    expect(medidas.botaoRight).toBeLessThanOrEqual(medidas.cardRight);
    expect(medidas.textoWidth).toBeGreaterThanOrEqual(150);
    expect(medidas.corpoTransborda).toBe(false);
  });

  test("ações da foto têm alvo de toque de 44 px e Remover fica recolhido", async ({ page, request }) => {
    const { headers } = await entrarComEmailLongo(page, request);
    const vistoria = await criarVistoriaAudit(request, headers);
    await enviarFotoAudit(request, headers, vistoria, vistoria.ambientes[0].id);
    await page.goto(`/imovel/${vistoria.id}/captura/${vistoria.ambientes[0].id}`);
    const card = page.locator(".capture-photo-entry").first();
    const maisAcoes = card.getByRole("button", { name: /^Mais ações da foto \d+$/ });
    await expect(maisAcoes).toBeVisible({ timeout: 25_000 });
    await expect(card.getByRole("button", { name: "Remover foto" })).toHaveCount(0);
    for (const botao of await card.locator(".capture-photo-entry__actions button").all()) {
      expect((await botao.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    await maisAcoes.focus();
    await page.keyboard.press("Enter");
    const remover = card.getByRole("button", { name: "Remover foto" });
    await expect(remover).toBeVisible();
    expect((await remover.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await page.keyboard.press("Tab");
    await expect(remover).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(remover).toHaveCount(0);
    await expect(maisAcoes).toBeFocused();
  });
});

test.describe("largura de leitura no desktop (T06)", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("falas da captura não ocupam a largura inteira da tela", async ({ page, request }) => {
    const { session, headers } = await criarClienteAudit(request);
    await entrarNaJornada(page, session);
    const vistoria = await criarVistoriaAudit(request, headers);
    await page.goto(`/imovel/${vistoria.id}/captura/${vistoria.ambientes[0].id}`);
    const fala = page.locator(".chat-bubble--ai").first();
    await expect(fala).toBeVisible();
    expect((await fala.boundingBox())!.width).toBeLessThanOrEqual(640);
  });
});
