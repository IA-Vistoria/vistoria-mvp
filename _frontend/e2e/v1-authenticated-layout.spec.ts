import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { semComplementoFotografico } from "./fixtures/sem-complemento";

const widths = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
];

async function captureQa(page: Page, screen: string, width: number) {
  if (process.env.V1_QA_SCREENSHOTS === "1") {
    await page.screenshot({ path: `/tmp/v1-qa-${screen}-${width}.png`, fullPage: true });
  }
}

async function openInspection(page: Page, path: "plano" | "ambientes", count: number) {
  const rooms = Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    tipo: "OUTRO",
    nome: `Ambiente ${index + 1}`,
    ordem: index,
  }));
  await page.route("**/api/vistorias/21", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      id: 21,
      version: 1,
      clienteId: 1,
      status: "EM_RASCUNHO",
      endereco: "Rua de teste, 21",
      tipoImovel: "APARTAMENTO",
      ambientes: rooms,
      dataCriacao: "2026-10-08T10:00:00",
      dataConclusao: null,
      imagens: [],
      analiseIa: null,
      manifestacoes: [],
    }),
  }));
  await page.goto("/login");
  await page.evaluate(() => localStorage.setItem("vistoria.session", JSON.stringify({
    token: "token-de-teste", tipo: "Bearer", usuarioId: 1, nome: "Teste", perfil: "ROLE_CLIENTE",
  })));
  await page.goto(`/imovel/21/${path}`);
}

async function openGuidedState(page: Page, path: "captura/1" | "gerando" | "checklist" | "verificacao" | "relatorio", reviewed = false, endereco = "Rua de teste, 21") {
  await semComplementoFotografico(page);
  const finding = {
    indice: 0, criterio: null, area: "Parede da janela", tipo: "UMIDADE", descricao: "Mancha na parede",
    evidencia: "Foto da sala", impacto: null, gravidade: "MEDIA", gravidadeNormalizada: "MEDIA",
    confianca: "ALTA", confiancaNormalizada: "ALTA", recomendacao: "Conferir de perto",
    localizacao: "Ao lado da janela", mensagemGuiada: "Na sala, aproxime a câmera da mancha ao lado da janela.",
    areaMarcada: { x: 0.2, y: 0.25, largura: 0.3, altura: 0.25 },
  };
  await page.route("**/api/vistorias/21", (route) => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify({
      id: 21, version: 2, clienteId: 1, // Captura só existe em rascunho; em revisão o guarda de jornada (T14) leva ao checklist.
      status: path === "relatorio" ? "RELATORIO_DISPONIVEL" : path === "gerando" ? "AGUARDANDO_IA" : path === "captura/1" ? "EM_RASCUNHO" : "REVISAO_PENDENTE",
      endereco, tipoImovel: "APARTAMENTO",
      ambientes: [{ id: 1, tipo: "SALA", nome: "Sala", ordem: 0 }], dataCriacao: "2026-10-08T10:00:00", dataConclusao: null,
      imagens: [{ id: 201, ambienteId: 1, ambienteNome: "Sala", categoria: "VISAO_GERAL", protocoloItem: null,
        dataUpload: "2026-10-08T10:10:00", conteudoUrl: "/api/vistorias/21/imagens/201/conteudo", statusAnalise: path === "gerando" ? "PROCESSANDO" : "CONCLUIDA" }],
      analiseIa: { version: 1, execucao: null, resultadoGeral: "APROVADO_COM_RESSALVAS", motivoResultadoGeral: null,
        ambientes: [{ id: 1, nome: "Sala", resultado: "APROVADO_COM_RESSALVAS", motivoResultado: "Conferir mancha" }],
        imagens: [{ imagemId: 201, storagePath: null, identificadorAnalise: null,
          ambiente: { id: 1, nome: "Sala", categoria: "VISAO_GERAL" }, resumoGeral: null, limitacoes: [],
          orientacaoNovaCaptura: null, qualidade: { utilizavel: true, nivel: "SUFICIENTE", problemas: [] }, achados: [finding] }] },
      manifestacoes: path === "relatorio" || reviewed ? [{ imagemId: 201, indiceAchado: 0, decisao: "CONTESTO", contexto: "Área já reparada", tipoCorrigido: null, revisadoEm: "2026-10-08T11:00:00" }] : [],
    }),
  }));
  await page.route("**/api/vistorias/21/ambientes/1/analises", (route) => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify([{ imagemId: 201, analise: { statusAnalise: "CONCLUIDA", resumoGeral: null, qualidade: "SUFICIENTE",
      achados: [{ indice: 0, tipo: "UMIDADE", descricao: "Mancha na parede", gravidade: "MEDIA", confianca: "ALTA",
        localizacao: "Ao lado da janela", mensagemGuiada: finding.mensagemGuiada, areaMarcada: finding.areaMarcada }] } }]),
  }));
  const photo = await readFile(resolve(process.cwd(), "../docs/spec/vini/design/prototype/assets/evidencia-sala-visao-geral.png"));
  await page.route("**/api/vistorias/21/imagens/201/conteudo", (route) => route.fulfill({ status: 200, contentType: "image/png", body: photo }));
  await page.goto("/login");
  await page.evaluate(() => localStorage.setItem("vistoria.session", JSON.stringify({
    token: "token-de-teste", tipo: "Bearer", usuarioId: 1, nome: "Carla Dias", perfil: "ROLE_CLIENTE",
  })));
  await page.goto(`/imovel/21/${path}`);
}

async function openHome(page: Page, active: boolean) {
  const inspection = {
    id: 21, version: 1, clienteId: 1, status: "EM_RASCUNHO", endereco: "Apto 704 · Ed. Alvorada", tipoImovel: "APARTAMENTO",
    ambientes: [{ id: 1, tipo: "SALA", nome: "Sala", ordem: 0 }, { id: 2, tipo: "COZINHA", nome: "Cozinha", ordem: 1 }],
    dataCriacao: "2026-10-08T10:00:00", dataConclusao: null,
    imagens: [{ id: 201, ambienteId: 1, ambienteNome: "Sala", categoria: "VISAO_GERAL", protocoloItem: null,
      dataUpload: "2026-10-08T10:10:00", conteudoUrl: "/api/vistorias/21/imagens/201/conteudo", statusAnalise: "CONCLUIDA" }],
    analiseIa: null, manifestacoes: [],
  };
  await page.route("**/api/vistorias/minhas?*", (route) => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify({
      content: active ? [inspection] : [], pagina: 0, tamanho: 10, totalElementos: active ? 1 : 0, totalPaginas: active ? 1 : 0,
    }),
  }));
  await page.goto("/login");
  await page.evaluate(() => localStorage.setItem("vistoria.session", JSON.stringify({
    token: "token-de-teste", tipo: "Bearer", usuarioId: 1, nome: "Carla Dias", perfil: "ROLE_CLIENTE",
  })));
  await page.goto("/");
}

for (const viewport of widths) {
  test.describe(`telas autenticadas V1 em ${viewport.width}px`, () => {
    test.use({ viewport });

    test("login mantém opção Google visível e hierarquia V1", async ({ page }) => {
      await page.goto("/login");
      await expect(page.getByRole("heading", { name: /Vistoria com olho técnico/ })).toBeVisible();
      await expect(page.getByText(/Google/).first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
      await captureQa(page, "01-login", viewport.width);
    });

    test("onboarding percorre os três quadros sem prometer envio", async ({ page }) => {
      await page.goto("/login");
      await page.evaluate(() => localStorage.setItem("vistoria.session", JSON.stringify({
        token: "token-de-teste", tipo: "Bearer", usuarioId: 1, nome: "Carla Dias", perfil: "ROLE_CLIENTE",
      })));
      await page.goto("/onboarding");
      const steps = [
        ["Você fotografa, eu analiso.", "02-onboarding"],
        ["Um roteiro, ambiente por ambiente.", "03-onboarding"],
        ["Sua foto vira documento.", "04-onboarding"],
      ] as const;
      for (const [title, screen] of steps) {
        await expect(page.getByRole("heading", { name: title })).toBeVisible();
        if (screen === "02-onboarding") {
          const clear = await page.locator(".onboarding__art").evaluate((art) => {
            const badge = art.querySelector(".onboarding__photo-card strong")?.getBoundingClientRect();
            const lens = art.querySelector(".onboarding__lens")?.getBoundingClientRect();
            return !!badge && !!lens && badge.right <= lens.left;
          });
          expect(clear).toBe(true);
        }
        if (screen === "03-onboarding") {
          const clear = await page.locator(".onboarding__art").evaluate((art) => {
            const speech = art.querySelector(".onboarding__speech")?.getBoundingClientRect();
            const lens = art.querySelector(".onboarding__lens")?.getBoundingClientRect();
            return !!speech && !!lens && speech.right <= lens.left;
          });
          expect(clear).toBe(true);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
        await captureQa(page, screen, viewport.width);
        if (screen !== "04-onboarding") await page.getByRole("button", { name: "Continuar" }).click();
      }
      await expect(page.getByText("Pronto para compartilhar")).toBeVisible();
    });

    test("início vazio orienta a primeira vistoria sem ação fictícia", async ({ page }) => {
      await openHome(page, false);
      await expect(page.getByRole("heading", { name: "Nenhuma vistoria ainda" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Nova vistoria" })).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Navegação principal" })).toBeInViewport();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
      await captureQa(page, "05-inicio-vazio", viewport.width);
    });

    test("início com vistoria usa progresso medido e não percentual fixo", async ({ page }) => {
      await openHome(page, true);
      await expect(page.getByText("Apto 704 · Ed. Alvorada")).toBeVisible();
      await expect(page.getByText("1/2", { exact: true }).first()).toBeVisible();
      await expect(page.getByText("Próximo: Cozinha")).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Navegação principal" })).toBeInViewport();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
      await captureQa(page, "06-inicio", viewport.width);
    });

    test("cadastro em uma etapa mantém campos e ação acessíveis", async ({ page }) => {
      await page.goto("/login");
      await page.evaluate(() => localStorage.setItem("vistoria.session", JSON.stringify({
        token: "token-de-teste", tipo: "Bearer", usuarioId: 1, nome: "Carla Dias", perfil: "ROLE_CLIENTE",
      })));
      await page.goto("/imovel/novo");
      await expect(page.getByRole("heading", { name: "Nova vistoria" })).toBeVisible();
      await expect(page.getByRole("textbox", { name: "Endereço do imóvel" })).toBeVisible();
      await captureQa(page, "07-cadastro-topo", viewport.width);
      await expect(page.getByText("Planta", { exact: true })).toHaveCount(0);
      const action = page.getByRole("button", { name: "Montar plano da vistoria" });
      await action.scrollIntoViewIfNeeded();
      await expect(action).toBeInViewport();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
      await captureQa(page, "07-cadastro", viewport.width);
    });

    test("roteiro com 30 ambientes não recorta campos e permite alcançar o último", async ({ page }) => {
      await openInspection(page, "plano", 30);
      const card = page.locator(".room-editor");
      await expect(card).toBeVisible();
      await captureQa(page, "08-roteiro-topo", viewport.width);
      expect(await card.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(1);
      const last = page.getByRole("textbox", { name: "Nome do ambiente 30" });
      await last.scrollIntoViewIfNeeded();
      await expect(last).toBeInViewport();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
      await captureQa(page, "08-roteiro", viewport.width);
    });

    test("orientações do roteiro acompanham a coluna dos ambientes", async ({ page }) => {
      await openInspection(page, "plano", 5);
      const editor = page.locator(".room-editor");
      await expect(editor).toBeVisible();
      await page.locator(".plan-screen__prep summary").click();
      await expect(page.getByText("Celular carregado e com espaço")).toBeVisible();

      const aligned = await page.locator(".plan-screen__body").evaluate((body) => {
        const editorRect = body.querySelector(".room-editor")!.getBoundingClientRect();
        return [".plan-screen__hint", ".plan-screen__prep", ".plan-screen__warning", ".plan-screen__save-link"]
          .map((selector) => {
            const rect = body.querySelector(selector)!.getBoundingClientRect();
            return Math.abs(rect.left - editorRect.left) <= 1 && Math.abs(rect.right - editorRect.right) <= 1;
          });
      });
      expect(aligned).toEqual([true, true, true, true]);
      const warning = page.locator(".plan-screen__warning");
      await warning.scrollIntoViewIfNeeded();
      await expect(warning).toBeInViewport();
      const save = page.getByRole("button", { name: "Salvar e sair" });
      await save.scrollIntoViewIfNeeded();
      await expect(save).toBeInViewport();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
      await captureQa(page, "08-roteiro-orientacoes", viewport.width);
    });

    test("card de progresso contém anel, etapas e ação sem recorte", async ({ page }) => {
      await openInspection(page, "ambientes", 9);
      const hero = page.locator(".environment-hero");
      await expect(hero).toBeVisible();
      expect(await hero.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(1);
      const action = hero.getByRole("button", { name: /^Continuar: / });
      await action.scrollIntoViewIfNeeded();
      await expect(action).toBeInViewport();
      const contained = await hero.evaluate((element) => {
        const heroRect = element.getBoundingClientRect();
        const ringRect = element.querySelector(".environment-hero__ring")?.getBoundingClientRect();
        const actionRect = element.querySelector(".environment-hero__action")?.getBoundingClientRect();
        return !!ringRect && !!actionRect && ringRect.left >= heroRect.left && ringRect.right <= heroRect.right
          && actionRect.bottom <= heroRect.bottom;
      });
      expect(contained).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
      await captureQa(page, "09-ambientes", viewport.width);
    });

    test("captura retoma foto analisada e orientação contextual sem chat livre", async ({ page }) => {
      await openGuidedState(page, "captura/1");
      await expect(page.getByText("Registre a visão geral do ambiente (2 de 4), mostrando o espaço inteiro.", { exact: true })).toBeVisible();
      const pularDetalhes = page.getByRole("button", { name: "Ir para os detalhes" });
      await expect(pularDetalhes).toBeVisible({ timeout: 15_000 });
      await pularDetalhes.click();
      await expect(page.getByText("Há um ponto indicado para conferir. Fotografe-o em detalhe, com boa iluminação.", { exact: true })).toBeVisible();
      await expect(page.getByRole("img", { name: "Foto 1 da sala" })).toBeVisible();
      await expect(page.getByText("Análise concluída")).toBeVisible();
      await expect(page.getByRole("textbox")).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
      await captureQa(page, "10-captura", viewport.width);
    });

    test("análise mostra progresso da foto sem antecipar conclusão", async ({ page }) => {
      await openGuidedState(page, "gerando");
      await expect(page.getByRole("heading", { name: "Analisando" })).toBeVisible();
      await expect(page.getByText("0 de 1 fotos analisadas")).toBeVisible();
      await expect(page.locator(".analysis-screen__header .badge")).toHaveText("0%");
      await expect(page.getByRole("img", { name: "0% das fotos analisadas" })).toBeVisible();
      await expect(page.locator(".analysis-hero__ring")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
      await captureQa(page, "13-analisar", viewport.width);
    });

    test("checklist mostra pendência real antes da revisão", async ({ page }) => {
      await openGuidedState(page, "checklist");
      await expect(page.getByRole("heading", { name: "Checklist da vistoria" })).toBeVisible();
      await expect(page.getByText("0 de 1 respostas registradas")).toBeVisible();
      await expect(page.getByRole("button", { name: "Continuar verificação", exact: true })).toBeVisible();
      await expect(page.locator(".checklist-hero__ring")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
      await captureQa(page, "14-checklist", viewport.width);
    });

    test("endereço longo no checklist não invade o anel", async ({ page }) => {
      await openGuidedState(page, "checklist", false, "Avenida dos Engenheiros e Arquitetos, Condomínio Jardim das Palmeiras, torre 4, apartamento 1201");
      const clear = await page.locator(".checklist-hero").evaluate((hero) => {
        const address = hero.querySelector("p")?.getBoundingClientRect();
        const ring = hero.querySelector(".checklist-hero__ring")?.getBoundingClientRect();
        return !!address && !!ring && address.right <= ring.left;
      });
      expect(clear).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    });

    test("verificação mostra foto e escolhas estruturadas para umidade", async ({ page }) => {
      await openGuidedState(page, "verificacao");
      // AD-014: a pergunta é local; a mensagem livre do provider não é exibida como instrução.
      await expect(page.getByText("Encoste a mão na área marcada: está úmida ou só escurecida?")).toBeVisible();
      await expect(page.getByText("Na sala, aproxime a câmera da mancha ao lado da janela.")).toHaveCount(0);
      await expect(page.getByRole("img", { name: "Foto do achado em verificação" })).toBeVisible();
      for (const choice of ["Está úmida", "Só escurecida", "Não é mancha", "Outra observação"]) {
        await expect(page.getByRole("button", { name: choice })).toBeEnabled();
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
      await captureQa(page, "15-verificacao", viewport.width);
    });

    test("checklist conferido reflete a contestação antes de formalizar", async ({ page }) => {
      await openGuidedState(page, "checklist", true);
      await expect(page.getByText("Respostas registradas", { exact: true })).toBeVisible();
      await expect(page.getByText("1 de 1 respostas registradas")).toBeVisible();
      await expect(page.getByText("Contestado")).toBeVisible();
      await expect(page.getByRole("button", { name: "Finalizar vistoria" })).toBeVisible();
      await expect(page.locator(".checklist-hero__ring svg")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
      await captureQa(page, "16-conferida", viewport.width);
    });

    test("relatório preserva contestação e PDF real sem overflow", async ({ page }) => {
      await openGuidedState(page, "relatorio");
      await expect(page.getByRole("heading", { name: "Relatório pronto" })).toBeVisible();
      await expect(page.getByText(/Contestado por você/)).toBeVisible();
      await expect(page.getByText("Área já reparada")).toBeVisible();
      await expect(page.getByRole("button", { name: "Baixar PDF" }).last()).toBeEnabled();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
      await captureQa(page, "17-relatorio", viewport.width);
    });
  });
}
