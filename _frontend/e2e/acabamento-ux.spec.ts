import { expect, test, type Page } from "@playwright/test";
import type { AuthSession } from "../src/lib/auth";
import { criarClienteAudit, entrarNaJornada } from "./fixtures/vistoria-audit";

/**
 * Acabamento de UX pós-deploy (spec .specs/features/acabamento-ux-2026-10-15):
 * UX-01 cabeçalho de Ambientes sem estourar a largura, UX-02 textos funcionais com pelo menos 12 px,
 * UX-03 agenda alcançável por teclado e UX-06 "Hoje" nunca recebe um horário que já passou.
 */

const ENDERECO_LONGO = "Avenida Engenheiro Presidente Doutor Juscelino Kubitschek de Oliveira, 12345, bloco B, apto 1204";

async function vistoriaComDataFutura(request: import("@playwright/test").APIRequestContext, headers: Record<string, string>) {
  const resposta = await request.post("/api/vistorias", {
    headers,
    data: {
      endereco: ENDERECO_LONGO,
      tipoImovel: "APARTAMENTO",
      dataVistoria: new Date(Date.now() + 5 * 86_400_000).toISOString(),
      ambientes: [
        { tipo: "AREA_SERVICO", nome: "Área de serviço e lavanderia com tanque" },
        { tipo: "SALA", nome: "Sala de estar e jantar integradas" },
        { tipo: "BANHEIRO", nome: "Banheiro social do corredor" },
      ],
    },
  });
  expect(resposta.status()).toBe(201);
  return resposta.json() as Promise<{ id: number }>;
}

async function tamanhoDaFonte(page: Page, seletor: string): Promise<number> {
  const alvo = page.locator(seletor).first();
  await expect(alvo, `elemento ${seletor} presente`).toBeAttached();
  return alvo.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
}

for (const largura of [320, 360, 390]) {
  test.describe(`UX-01 cabeçalho de Ambientes em ${largura} px`, () => {
    test.use({ viewport: { width: largura, height: 700 } });

    test("cabe na largura, sem colisão, com etapa em uma linha e alvos de 44 px", async ({ page, request }) => {
      const { session, headers } = await criarClienteAudit(request);
      const vistoria = await vistoriaComDataFutura(request, headers);
      await entrarNaJornada(page, session as AuthSession);
      await page.goto(`/imovel/${vistoria.id}/ambientes`);
      await page.waitForSelector(".environments-screen__header");

      const medidas = await page.evaluate(() => {
        const cabecalho = document.querySelector(".environments-screen__header")!;
        const filhos = [...cabecalho.querySelectorAll<HTMLElement>("button, .badge, .environments-screen__stage")];
        const caixas = filhos.map((el) => ({
          nome: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30),
          interativo: el.tagName === "BUTTON",
          r: el.getBoundingClientRect(),
          el,
        }));
        const colisoes: string[] = [];
        for (let i = 0; i < caixas.length; i++) {
          for (let j = i + 1; j < caixas.length; j++) {
            if (caixas[i].el.contains(caixas[j].el) || caixas[j].el.contains(caixas[i].el)) continue;
            const a = caixas[i].r;
            const b = caixas[j].r;
            const ix = Math.min(a.right, b.right) - Math.max(a.left, b.left);
            const iy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
            if (ix > 1 && iy > 1) colisoes.push(`${caixas[i].nome} × ${caixas[j].nome}`);
          }
        }
        const etapa = cabecalho.querySelector<HTMLElement>(".environments-screen__stage")!;
        const tamanhoEtapa = parseFloat(getComputedStyle(etapa).fontSize);
        return {
          documento: document.documentElement.scrollWidth,
          viewport: window.innerWidth,
          foraDaTela: caixas.filter((c) => c.r.right > window.innerWidth + 0.5 || c.r.left < -0.5).map((c) => c.nome),
          colisoes,
          etapaEmUmaLinha: etapa.getBoundingClientRect().height < tamanhoEtapa * 1.9,
          alvosPequenos: caixas
            .filter((c) => c.interativo && (c.r.width < 43.5 || c.r.height < 43.5))
            .map((c) => `${c.nome} ${Math.round(c.r.width)}×${Math.round(c.r.height)}`),
        };
      });

      expect(medidas.documento, "sem rolagem horizontal").toBeLessThanOrEqual(medidas.viewport);
      expect(medidas.foraDaTela, "nada do cabeçalho fora da tela").toEqual([]);
      expect(medidas.colisoes, "sem sobreposição entre os itens").toEqual([]);
      expect(medidas.etapaEmUmaLinha, "'Etapa 1 de 4' em uma linha").toBe(true);
      expect(medidas.alvosPequenos, "alvos de toque de pelo menos 44 px").toEqual([]);
    });

    test("título, link e contador da seção Ambientes não colidem e o link tem alvo de 44 px", async ({ page, request }) => {
      const { session, headers } = await criarClienteAudit(request);
      const vistoria = await vistoriaComDataFutura(request, headers);
      await entrarNaJornada(page, session as AuthSession);
      await page.goto(`/imovel/${vistoria.id}/ambientes`);
      await page.waitForSelector(".environments-screen__title");

      const secao = await page.evaluate(() => {
        const titulo = document.querySelector(".environments-screen__title")!;
        const h2 = titulo.querySelector<HTMLElement>("h2")!;
        const link = titulo.querySelector<HTMLElement>("a")!;
        const contador = titulo.querySelector<HTMLElement>("strong")!;
        const linhasDe = (el: HTMLElement) => {
          const faixa = document.createRange();
          faixa.selectNodeContents(el);
          return new Set([...faixa.getClientRects()].map((r) => Math.round(r.top))).size;
        };
        const itens = [
          { nome: "título", el: h2 },
          { nome: "link", el: link },
          { nome: "contador", el: contador },
        ].map((i) => ({ ...i, r: i.el.getBoundingClientRect() }));
        const problemas: string[] = [];
        for (let i = 0; i < itens.length; i++) {
          for (let j = i + 1; j < itens.length; j++) {
            const a = itens[i].r;
            const b = itens[j].r;
            const mesmaLinha = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
            const folga = Math.max(a.left, b.left) - Math.min(a.right, b.right);
            if (mesmaLinha && folga < 8) problemas.push(`${itens[i].nome} e ${itens[j].nome} na mesma linha com ${Math.round(folga)} px de folga`);
          }
        }
        return {
          documento: document.documentElement.scrollWidth,
          viewport: window.innerWidth,
          problemas,
          linhasDoLink: linhasDe(link),
          linhasDoTitulo: linhasDe(h2),
          alvoDoLink: { largura: Math.round(itens[1].r.width), altura: Math.round(itens[1].r.height) },
        };
      });

      expect(secao.documento, "sem rolagem horizontal").toBeLessThanOrEqual(secao.viewport);
      expect(secao.problemas, "itens separados por pelo menos 8 px").toEqual([]);
      expect(secao.linhasDoLink, "'Editar ambientes' em uma linha").toBe(1);
      expect(secao.linhasDoTitulo, "'Ambientes' em uma linha").toBe(1);
      expect(secao.alvoDoLink.altura, "alvo do link").toBeGreaterThanOrEqual(44);
    });

    test("a ordem do teclado segue a ordem visual e o menu abre dentro da tela", async ({ page, request }) => {
      const { session, headers } = await criarClienteAudit(request);
      const vistoria = await vistoriaComDataFutura(request, headers);
      await entrarNaJornada(page, session as AuthSession);
      await page.goto(`/imovel/${vistoria.id}/ambientes`);
      await page.waitForSelector(".environments-screen__header");

      const nomes: string[] = [];
      for (let i = 0; i < 4; i++) {
        await page.keyboard.press("Tab");
        nomes.push(await page.evaluate(() => (document.activeElement?.getAttribute("aria-label") || document.activeElement?.textContent || "").trim().slice(0, 40)));
      }
      expect(nomes).toEqual(["Voltar", "Adicionar ao calendário", "Editar", "Mais opções"]);

      await page.getByRole("button", { name: "Mais opções" }).click();
      const menu = page.locator(".environments-screen__header").getByRole("link", { name: "Editar ambientes" });
      await expect(menu).toBeVisible();
      const caixa = await menu.boundingBox();
      expect(caixa!.x).toBeGreaterThanOrEqual(0);
      expect(caixa!.x + caixa!.width).toBeLessThanOrEqual(largura);
    });
  });
}

test.describe("UX-02 textos funcionais com pelo menos 12 px", () => {
  test.use({ viewport: { width: 360, height: 700 } });

  test("Ambientes, Ajuda e agenda do novo imóvel", async ({ page, request }) => {
    const { session, headers } = await criarClienteAudit(request);
    const vistoria = await vistoriaComDataFutura(request, headers);
    await entrarNaJornada(page, session as AuthSession);

    await page.goto(`/imovel/${vistoria.id}/ambientes`);
    expect(await tamanhoDaFonte(page, ".environments-screen__stage"), "etapa").toBeGreaterThanOrEqual(12);
    expect(await tamanhoDaFonte(page, ".environments-screen__header .badge"), "contador de ambientes").toBeGreaterThanOrEqual(12);

    await page.goto("/ajuda");
    expect(await tamanhoDaFonte(page, ".prazos-gerais__aviso"), "aviso de prazos").toBeGreaterThanOrEqual(12);

    await page.goto("/imovel/novo");
    expect(await tamanhoDaFonte(page, ".agenda__dia-semana"), "dia da semana").toBeGreaterThanOrEqual(12);
    expect(await tamanhoDaFonte(page, ".agenda__dia-mes"), "mês").toBeGreaterThanOrEqual(12);
    expect(await tamanhoDaFonte(page, ".agenda__periodo-nome"), "período").toBeGreaterThanOrEqual(12);
    await page.getByText("Outra data e hora").click();
    expect(await tamanhoDaFonte(page, ".agenda__outra label"), "rótulo da outra data").toBeGreaterThanOrEqual(12);

    // O texto maior não pode empurrar os dias para fora do cartão nem criar rolagem horizontal.
    const largura = await page.evaluate(() => ({ documento: document.documentElement.scrollWidth, viewport: window.innerWidth }));
    expect(largura.documento).toBeLessThanOrEqual(largura.viewport);
  });
});

test.describe("UX-03 alcance da agenda em telas baixas", () => {
  for (const altura of [568, 640]) {
    test(`o último horário recebe foco e não fica sob o botão fixo em 320×${altura}`, async ({ page, request }) => {
      const { session } = await criarClienteAudit(request);
      await page.setViewportSize({ width: 320, height: altura });
      await entrarNaJornada(page, session as AuthSession);
      await page.goto("/imovel/novo");

      const ultimo = page.locator(".agenda__horario").last();
      await ultimo.focus();
      const estado = await page.evaluate(() => {
        const alvo = [...document.querySelectorAll<HTMLElement>(".agenda__horario")].pop()!;
        const r = alvo.getBoundingClientRect();
        const noCentro = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { focado: document.activeElement === alvo, tapado: noCentro !== alvo && !alvo.contains(noCentro) };
      });
      expect(estado.focado).toBe(true);
      expect(estado.tapado, "nada cobre o horário focado").toBe(false);
    });
  }
});

test.describe("UX-06 Hoje nunca recebe um horário que já passou", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("às 16:30, Hoje oferece 17:00 e é esse horário que vai para a API", async ({ page, request }) => {
    const { session } = await criarClienteAudit(request);
    // Quinta, 15/10/2026 às 16:30 em São Paulo.
    await page.clock.install({ time: new Date("2026-10-15T19:30:00Z") });
    await entrarNaJornada(page, session as AuthSession);
    await page.goto("/imovel/novo");

    await page.getByRole("button", { name: "Quinta, 15 de outubro" }).click();

    await expect(page.locator('.agenda__horario[aria-pressed="true"]')).toHaveText("17:00");
    const nove = page.getByRole("button", { name: "09:00", exact: true });
    await expect(nove).toBeDisabled();
    await expect(nove).toHaveAttribute("aria-pressed", "false");

    await page.getByRole("textbox", { name: "Endereço do imóvel" }).fill("Rua do Relógio, 16");
    const envio = page.waitForRequest((r) => r.url().endsWith("/api/vistorias") && r.method() === "POST");
    await page.getByRole("button", { name: "Montar plano da vistoria" }).click();
    expect((await envio).postDataJSON().dataVistoria).toBe("2026-10-15T20:00:00.000Z");
  });

  test("às 21:00, Hoje fica indisponível e a tela manda escolher outro dia", async ({ page, request }) => {
    const { session } = await criarClienteAudit(request);
    // Quinta, 15/10/2026 às 21:00 em São Paulo: não sobra nenhum horário da grade.
    await page.clock.install({ time: new Date("2026-10-16T00:00:00Z") });
    await entrarNaJornada(page, session as AuthSession);
    await page.goto("/imovel/novo");

    await expect(page.getByRole("button", { name: "Quinta, 15 de outubro" })).toBeDisabled();
    await expect(page.getByText("Hoje não há mais horários. Escolha outro dia.")).toBeVisible();
    await expect(page.locator('.agenda__horario[aria-pressed="true"]')).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Sem data por enquanto" })).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("button", { name: "Sexta, 16 de outubro" }).click();
    await expect(page.locator('.agenda__horario[aria-pressed="true"]')).toHaveText("09:00");
  });
});
