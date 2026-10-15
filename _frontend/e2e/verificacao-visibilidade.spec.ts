import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { semComplementoFotografico } from "./fixtures/sem-complemento";

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

function achado(mensagemGuiada: string, area = "Parede") {
  return {
    // A descrição do provider aparece como observação atribuída; a pergunta é local.
    indice: 0, criterio: null, area, tipo: "UMIDADE", descricao: mensagemGuiada,
    evidencia: "Foto da sala", impacto: null, gravidade: "MEDIA", gravidadeNormalizada: "MEDIA",
    confianca: "ALTA", confiancaNormalizada: "ALTA", recomendacao: "Conferir de perto",
    localizacao: "Ao lado da janela", mensagemGuiada, areaMarcada: { x: 0.2, y: 0.25, largura: 0.3, altura: 0.25 },
  };
}

function imagemAnalisada(imagemId: number, mensagemGuiada: string, area = "Parede") {
  return {
    imagemId, storagePath: null, identificadorAnalise: null,
    ambiente: { id: 1, nome: "Sala", categoria: "VISAO_GERAL" }, resumoGeral: null, limitacoes: [],
    orientacaoNovaCaptura: null, qualidade: null, achados: [achado(mensagemGuiada, area)],
  };
}

const vistoria = {
  id: 21, version: 2, clienteId: 1, status: "REVISAO_PENDENTE", endereco: "Rua de teste, 21", tipoImovel: "APARTAMENTO",
  ambientes: [{ id: 1, tipo: "SALA", nome: "Sala", ordem: 0 }], dataCriacao: "2026-10-08T10:00:00", dataConclusao: null,
  imagens: [201, 202, 203].map((id) => ({ id, ambienteId: 1, ambienteNome: "Sala", categoria: "VISAO_GERAL", protocoloItem: null,
    dataUpload: "2026-10-08T10:10:00", conteudoUrl: `/api/vistorias/21/imagens/${id}/conteudo`, statusAnalise: "CONCLUIDA" })),
  analiseIa: { version: 1, execucao: null, resultadoGeral: "APROVADO_COM_RESSALVAS", motivoResultadoGeral: null,
    ambientes: [{ id: 1, nome: "Sala", resultado: "APROVADO_COM_RESSALVAS", motivoResultado: "Conferir manchas" }],
    imagens: [imagemAnalisada(201, "Primeiro item: notei uma mancha escura perto do box. Toque para ver se está úmida.", "Box"),
      imagemAnalisada(202, "Segundo item: notei uma mancha escura perto da porta. Toque para ver se está úmida.", "Porta"),
      imagemAnalisada(203, "Terceiro item: notei uma mancha escura no rodapé. Toque para ver se está úmida.", "Rodapé")] },
  manifestacoes: [],
};

async function abrirVerificacao(page: Page, opcoes: { primeiraCorrompidaUmaVez?: boolean; segundaIntegralCorrompidaUmaVez?: boolean } = {}) {
  await semComplementoFotografico(page);
  const foto = await readFile(resolve(process.cwd(), "../docs/spec/vini/design/prototype/assets/evidencia-sala-visao-geral.png"));
  await page.route("**/api/vistorias/21", (route) => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify(opcoes.segundaIntegralCorrompidaUmaVez ? {
      ...vistoria, apontamentos: [{
        id: "consolidado", ambienteId: 1, ambienteNome: "Sala", elemento: "PAREDES", defeito: "UMIDADE", titulo: "Parede · umidade",
        gravidade: "MEDIA", confianca: "ALTA", representante: { imagemId: 201, indiceAchado: 0 },
        membros: [{ imagemId: 201, indiceAchado: 0 }, { imagemId: 202, indiceAchado: 0 }], fotos: [201, 202], respondido: false, decisao: null,
      }],
    } : vistoria),
  }));
  await page.route(/\/api\/vistorias\/21\/revisao/, (route) => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify(vistoria),
  }));
  let corrompidas = opcoes.primeiraCorrompidaUmaVez ? 1 : 0;
  let segundaCorrompida = opcoes.segundaIntegralCorrompidaUmaVez ? 1 : 0;
  await page.route("**/api/vistorias/21/imagens/201/conteudo", (route) => {
    if (corrompidas > 0) {
      corrompidas -= 1;
      return route.fulfill({ status: 200, contentType: "image/png", body: Buffer.from("isto não é uma imagem") });
    }
    return route.fulfill({ status: 200, contentType: "image/png", body: foto });
  });
  for (const atrasada of [202, 203]) {
    await page.route(`**/api/vistorias/21/imagens/${atrasada}/conteudo`, async (route) => {
      if (atrasada === 202 && segundaCorrompida > 0) {
        segundaCorrompida -= 1;
        await route.fulfill({ status: 200, contentType: "image/png", body: Buffer.from("foto integral inválida") });
        return;
      }
      await new Promise((resolveDelay) => setTimeout(resolveDelay, 1000));
      await route.fulfill({ status: 200, contentType: "image/png", body: foto });
    });
  }
  await page.goto("/login");
  await page.evaluate(() => localStorage.setItem("vistoria.session", JSON.stringify({
    token: "token-de-teste", tipo: "Bearer", usuarioId: 1, nome: "Carla Dias", perfil: "ROLE_CLIENTE",
  })));
  await page.goto("/imovel/21/verificacao");
}

test("opções de cada item ficam visíveis depois que a foto atrasada carrega", async ({ page }) => {
  await abrirVerificacao(page);
  const fotos = page.getByRole("img", { name: "Foto do achado em verificação" });
  const primeiraOpcao = page.getByRole("button", { name: "Está úmida" });

  for (const [item, mensagem] of [[2, "Segundo item"], [3, "Terceiro item"]] as const) {
    await primeiraOpcao.click();
    await expect(page.getByText(mensagem)).toBeVisible();
    await expect(fotos).toHaveCount(item);
    await expect.poll(() => fotos.nth(item - 1).evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    await expect(primeiraOpcao).toBeEnabled();
    // As opções ficam no rodapé persistente e precisam permanecer inteiras na viewport.
    await expect.poll(() => primeiraOpcao.evaluate((botao) => {
      const footer = botao.closest(".verification-screen__footer")!.getBoundingClientRect();
      const caixa = botao.getBoundingClientRect();
      return caixa.top >= Math.max(footer.top, 0) && caixa.bottom <= Math.min(footer.bottom, window.innerHeight);
    }), { message: `primeira opção do item ${item} visível`, timeout: 3000 }).toBe(true);
  }
});

test("decisão fica bloqueada enquanto a próxima foto carrega", async ({ page }) => {
  await abrirVerificacao(page);
  const primeiraOpcao = page.getByRole("button", { name: "Está úmida" });
  await primeiraOpcao.click();
  await expect(page.getByText("Segundo item")).toBeVisible();
  await expect(primeiraOpcao).toBeDisabled();
  await expect(page.getByText("Carregando foto do apontamento…")).toBeVisible();
  await expect(primeiraOpcao).toBeEnabled({ timeout: 5000 });
});

test("foto com bytes inválidos bloqueia a decisão e o retry recupera", async ({ page }) => {
  await abrirVerificacao(page, { primeiraCorrompidaUmaVez: true });
  await expect(page.getByRole("alert").filter({ hasText: "Não foi possível carregar a foto" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Está úmida" })).toBeDisabled();
  await page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(page.getByRole("button", { name: "Está úmida" })).toBeEnabled();
  await expect(page.getByRole("img", { name: "Foto do achado em verificação" })).toHaveCount(1);
});

test("foto integral abre em diálogo com zoom e fecha devolvendo o foco", async ({ page }) => {
  await abrirVerificacao(page);
  const abrir = page.getByRole("button", { name: "Ver foto inteira" });
  await abrir.click();
  const dialog = page.getByRole("dialog", { name: "Fotos do apontamento" });
  await expect(dialog.getByRole("img", { name: "Foto 1 de 1 do apontamento · Sala" })).toBeVisible();
  await dialog.getByRole("button", { name: "Ampliar" }).click();
  await expect(dialog.getByRole("status")).toHaveText("Zoom 150%");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(abrir).toBeFocused();
});

test("retry de foto integral de membro consolidado busca novos bytes e recupera", async ({ page }) => {
  let buscasSegunda = 0;
  let revisoes = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/imagens/202/conteudo")) buscasSegunda += 1;
    if (request.url().includes("/revisao") && request.method() === "PUT") revisoes += 1;
  });
  await abrirVerificacao(page, { segundaIntegralCorrompidaUmaVez: true });
  await page.getByRole("button", { name: "Ver as 2 fotos" }).click();
  const dialog = page.getByRole("dialog", { name: "Fotos do apontamento" });
  await dialog.getByRole("button", { name: "Próxima foto" }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await dialog.getByRole("button", { name: "Tentar novamente" }).click();
  const foto = dialog.getByRole("img", { name: "Foto 2 de 2 do apontamento · Sala" });
  await expect.poll(() => foto.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  expect(buscasSegunda).toBe(2);
  expect(revisoes).toBe(0);
});
