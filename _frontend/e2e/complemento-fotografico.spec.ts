import { expect, test, type Page } from "@playwright/test";

import {
  FOTO_AUDIT, buscarVistoriaAudit, criarClienteAudit, criarVistoriaAudit, entrarNaJornada, enviarFotoAudit,
  prepararRevisaoParaEsclarecer, responderApontamentoAudit, submeterAudit,
} from "./fixtures/vistoria-audit";
import type { ComplementoFotografico } from "../src/features/vistoria/types";

const REFORCO = /O detalhe reforça o indício nas fotos/;

async function abrirVerificacao(page: Page, vistoriaId: number, apontamentoId: string) {
  await page.goto(`/imovel/${vistoriaId}/verificacao?apontamento=${encodeURIComponent(apontamentoId)}`);
}

test.describe("esclarecimento por foto complementar", () => {
  test("Escape recusa só o aviso de câmera e preserva o ponto e o foco", async ({ page, request }) => {
    const { session, headers, vistoria } = await prepararRevisaoParaEsclarecer(request);
    await entrarNaJornada(page, session);
    await abrirVerificacao(page, vistoria.id, vistoria.apontamentos![0].id);
    await page.getByRole("button", { name: "Fotografar o detalhe deste ponto" }).click();
    const detalhe = page.getByRole("dialog", { name: "Detalhe do ponto" });
    const fotografar = detalhe.getByRole("button", { name: "Tirar foto do detalhe" });
    await fotografar.click();
    await expect(page.getByRole("dialog", { name: "Antes de abrir a câmera" })).toBeVisible();

    await page.keyboard.press("Escape");

    await expect(page.getByRole("dialog", { name: "Antes de abrir a câmera" })).toHaveCount(0);
    await expect(detalhe).toBeVisible();
    await expect(fotografar).toBeFocused();
    expect((await buscarVistoriaAudit(request, headers, vistoria.id)).status).toBe("REVISAO_PENDENTE");
    await page.keyboard.press("Escape");
    await expect(detalhe).toHaveCount(0);
  });

  test("jornada integrada: esclarece pela verificação, recarrega, mantém a resposta anterior, responde e formaliza parcial", async ({ page, request }) => {
    const { session, headers, vistoria } = await prepararRevisaoParaEsclarecer(request);
    const ponto = vistoria.apontamentos![0];
    await responderApontamentoAudit(request, headers, vistoria.id, ponto, "CONTESTO", "Achei que era sombra.");
    await entrarNaJornada(page, session);

    await abrirVerificacao(page, vistoria.id, ponto.id);
    await expect(page.getByText(/Resposta registrada: Contestado/)).toBeVisible();
    const fotografar = page.getByRole("button", { name: "Fotografar o detalhe deste ponto" });
    await expect(fotografar).toBeEnabled();
    await fotografar.click();
    await expect(page.getByRole("dialog", { name: "Detalhe do ponto" })).toBeVisible();
    await page.getByTestId("esclarecer-gallery-input").setInputFiles(FOTO_AUDIT);

    await expect(page).toHaveURL(new RegExp(`/imovel/${vistoria.id}/captura/${ponto.ambienteId}\\?complemento=[0-9a-f-]{36}&retorno=VERIFICACAO`));
    // recarregar a captura retoma o mesmo complemento pelo ID da URL, sem enviar de novo
    await page.reload();
    const resposta = page.getByTestId(/^resposta-/).filter({ hasText: REFORCO });
    await expect(resposta).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(/Detalhe do ponto ·/)).toBeVisible();
    await expect(resposta).not.toContainText(/confirmado|resolvido/i);
    const lista = await (await request.get(`/api/vistorias/${vistoria.id}/complementos`, { headers })).json() as ComplementoFotografico[];
    expect(lista).toHaveLength(1);

    await page.getByRole("button", { name: "Voltar à conferência" }).click();
    await expect(page).toHaveURL(/\/verificacao\?origem=\d+-\d+/, { timeout: 60_000 });
    await expect(page.getByText("Resposta anterior")).toBeVisible();
    await expect(page.getByText("Resultado do detalhe")).toBeVisible();
    await expect(page.getByText(/Achei que era sombra/)).toBeVisible();
    // nenhuma resposta vem preselecionada: a decisão é da pessoa
    const escolhas = page.locator(".verification-screen__choices button");
    await expect(escolhas.first()).toBeEnabled({ timeout: 20_000 });
    await escolhas.first().click();
    await expect(page).toHaveURL(new RegExp(`/imovel/${vistoria.id}/checklist`), { timeout: 20_000 });

    // os demais pontos são respondidos pela API; a formalização parcial exige a ciência do fechamento
    let atual = await buscarVistoriaAudit(request, headers, vistoria.id);
    for (const pendente of (atual.apontamentos ?? []).filter((item) => !item.respondido)) {
      await responderApontamentoAudit(request, headers, vistoria.id, pendente, "CONCORDO");
    }
    atual = await buscarVistoriaAudit(request, headers, vistoria.id);
    expect(atual.apontamentos?.every((item) => item.respondido)).toBe(true);
    await page.reload();
    await page.getByRole("button", { name: "Finalizar vistoria" }).first().click();
    const dialogo = page.getByRole("dialog");
    const ciente = dialogo.getByRole("checkbox");
    if (await ciente.count()) await ciente.check();
    await dialogo.getByRole("button", { name: /Finalizar vistoria|Gerar relatório parcial/ }).click();
    await expect(page).toHaveURL(new RegExp(`/imovel/${vistoria.id}/relatorio`), { timeout: 60_000 });
    const final = await buscarVistoriaAudit(request, headers, vistoria.id);
    expect(final.status).toBe("RELATORIO_DISPONIVEL");
  });

  test("abrir e fechar o sheet não envia nada nem reabre a vistoria", async ({ page, request }) => {
    const { session, headers, vistoria } = await prepararRevisaoParaEsclarecer(request);
    const posts: string[] = [];
    page.on("request", (pedido) => { if (pedido.method() !== "GET") posts.push(`${pedido.method()} ${pedido.url()}`); });
    await entrarNaJornada(page, session);

    await abrirVerificacao(page, vistoria.id, vistoria.apontamentos![0].id);
    const abrir = page.getByRole("button", { name: "Fotografar o detalhe deste ponto" });
    await abrir.click();
    await page.getByRole("dialog", { name: "Detalhe do ponto" }).getByRole("button", { name: "Cancelar" }).click();

    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(abrir).toBeFocused();
    expect(posts).toEqual([]);
    expect((await buscarVistoriaAudit(request, headers, vistoria.id)).status).toBe("REVISAO_PENDENTE");
  });

  test("duas abas: a aba desatualizada é recusada e não duplica o esclarecimento", async ({ browser, page, request }) => {
    const { session, headers, vistoria } = await prepararRevisaoParaEsclarecer(request);
    const ponto = vistoria.apontamentos![0];
    await entrarNaJornada(page, session);
    await abrirVerificacao(page, vistoria.id, ponto.id);
    await expect(page.getByRole("button", { name: "Fotografar o detalhe deste ponto" })).toBeEnabled();

    // a outra aba envia primeiro e a vistoria é reaberta no servidor
    const segunda = await (await browser.newContext()).newPage();
    await entrarNaJornada(segunda, session);
    await abrirVerificacao(segunda, vistoria.id, ponto.id);
    await segunda.getByRole("button", { name: "Fotografar o detalhe deste ponto" }).click();
    await segunda.getByTestId("esclarecer-gallery-input").setInputFiles(FOTO_AUDIT);
    await expect(segunda).toHaveURL(/captura\/\d+\?complemento=/);

    await page.getByRole("button", { name: "Fotografar o detalhe deste ponto" }).click();
    await page.getByTestId("esclarecer-gallery-input").setInputFiles(FOTO_AUDIT);

    await expect(page.getByRole("dialog", { name: "Detalhe do ponto" }).getByRole("alert")).toContainText(/alterada por outra sessão|não está mais disponível/);
    const lista = await (await request.get(`/api/vistorias/${vistoria.id}/complementos`, { headers })).json() as ComplementoFotografico[];
    expect(lista).toHaveLength(1);
  });

  test("relatório formalizado em outra aba: o envio é recusado com a mensagem do servidor", async ({ page, request }) => {
    const { session, headers, vistoria } = await prepararRevisaoParaEsclarecer(request);
    await entrarNaJornada(page, session);
    await abrirVerificacao(page, vistoria.id, vistoria.apontamentos![0].id);
    await expect(page.getByRole("button", { name: "Fotografar o detalhe deste ponto" })).toBeEnabled();

    for (const apontamento of vistoria.apontamentos!) await responderApontamentoAudit(request, headers, vistoria.id, apontamento, "CONCORDO");
    expect((await request.post(`/api/vistorias/${vistoria.id}/relatorio`, { headers })).status()).toBe(200);

    await page.getByRole("button", { name: "Fotografar o detalhe deste ponto" }).click();
    await page.getByTestId("esclarecer-gallery-input").setInputFiles(FOTO_AUDIT);

    await expect(page.getByRole("dialog", { name: "Detalhe do ponto" }).getByRole("alert")).toContainText("formalizado");
    expect(((await (await request.get(`/api/vistorias/${vistoria.id}/complementos`, { headers })).json()) as unknown[])).toHaveLength(0);
  });

  test.describe("captura (rascunho)", () => {
    async function rascunhoComFotosAnalisadas(request: Parameters<typeof criarClienteAudit>[0]) {
      const { session, headers } = await criarClienteAudit(request);
      let vistoria = await criarVistoriaAudit(request, headers, [{ tipo: "SALA", nome: "Sala" }], "Rua do Rascunho E2E, 14");
      for (let i = 0; i < 4; i++) vistoria = await enviarFotoAudit(request, headers, vistoria, vistoria.ambientes[0].id);
      return { session, headers, vistoria };
    }

    test("adiar e cancelar conservam fotos e etapa; dois envios seguidos criam um único complemento", async ({ page, request }) => {
      const { session, headers, vistoria } = await rascunhoComFotosAnalisadas(request);
      let envios = 0;
      await page.route(/\/api\/vistorias\/\d+\/complementos$/, async (route) => {
        if (route.request().method() === "POST") {
          envios += 1;
          await new Promise((resolver) => setTimeout(resolver, 1200));
        }
        await route.continue();
      });
      await entrarNaJornada(page, session);
      await page.goto(`/imovel/${vistoria.id}/captura/${vistoria.ambientes[0].id}`);

      const cartoes = page.getByRole("region", { name: "Detalhar um ponto" });
      await expect(cartoes.first()).toBeVisible({ timeout: 40_000 });
      const total = await cartoes.count();
      const rotuloPrimario = await page.getByTestId("btn-captura-primario").textContent();
      // adiar: só aquele cartão some e nada é enviado
      await cartoes.first().getByRole("button", { name: "Continuar sem detalhe" }).click();
      await expect(cartoes).toHaveCount(total - 1);
      expect(envios).toBe(0);
      await page.reload();
      const novoCartao = cartoes.first();
      await expect(novoCartao).toBeVisible({ timeout: 40_000 });
      await expect(cartoes).toHaveCount(total);
      // cancelar o sheet não altera etapa nem fotos
      await novoCartao.getByRole("button", { name: /Detalhar/ }).first().click();
      await page.getByRole("dialog", { name: "Detalhe do ponto" }).getByRole("button", { name: "Cancelar" }).click();
      expect(envios).toBe(0);
      await expect(page.getByTestId("btn-captura-primario")).toHaveText(rotuloPrimario ?? "");

      // dois envios seguidos do mesmo arquivo: só um chega ao servidor
      await novoCartao.getByRole("button", { name: /Detalhar/ }).first().click();
      const entrada = page.getByTestId("complemento-gallery-input");
      await entrada.setInputFiles(FOTO_AUDIT);
      await entrada.setInputFiles(FOTO_AUDIT);
      await expect(page.getByTestId(/^resposta-/).filter({ hasText: REFORCO })).toBeVisible({ timeout: 40_000 });
      expect(envios).toBe(1);
      const lista = await (await request.get(`/api/vistorias/${vistoria.id}/complementos`, { headers })).json() as unknown[];
      expect(lista).toHaveLength(1);
    });

    test("outra região e inconclusivo pedem cautela sem concluir (contrato com respostas interceptadas)", async ({ page, request }) => {
      const { session, headers, vistoria } = await rascunhoComFotosAnalisadas(request);
      const comDetalhe = await enviarFotoAudit(request, headers, vistoria, vistoria.ambientes[0].id, "DETALHE");
      const detalhe = comDetalhe.imagens.find((imagem) => imagem.categoria === "DETALHE")!;
      const origem = comDetalhe.imagens[0];
      const complemento: ComplementoFotografico = {
        id: "99999999-9999-4999-8999-999999999999", solicitacaoId: "88888888-8888-4888-8888-888888888888",
        imagemDetalheId: detalhe.id, ambienteId: vistoria.ambientes[0].id,
        origem: { imagemId: origem.id, indiceAchado: 0, analiseHash: "a".repeat(64) }, statusAnalise: "CONCLUIDA",
        resultadoComparacao: "INCONCLUSIVO", correspondencia: "OUTRA_REGIAO", qualidade: "SUFICIENTE",
        indicesAchadosRelacionados: [], limitacoes: [], dataCriacao: "2026-10-14T10:00:00Z",
      };
      await page.route("**/api/vistorias/*/complementos", (route) => route.request().method() === "GET"
        ? route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([complemento]) })
        : route.continue());
      await entrarNaJornada(page, session);
      await page.goto(`/imovel/${vistoria.id}/captura/${vistoria.ambientes[0].id}`);

      const resposta = page.getByTestId(`resposta-${detalhe.id}`);
      await expect(resposta).toContainText("Ainda não foi possível esclarecer este ponto", { timeout: 40_000 });
      await expect(resposta).toContainText("outra região");
      await expect(resposta).not.toContainText(/confirmado|resolvido|reforça/i);
    });

    test("falha da comparação: tentar de novo e seguir sem o esclarecimento (contrato com respostas interceptadas)", async ({ page, request }) => {
      const { session, headers, vistoria } = await rascunhoComFotosAnalisadas(request);
      const comDetalhe = await enviarFotoAudit(request, headers, vistoria, vistoria.ambientes[0].id, "DETALHE");
      const detalhe = comDetalhe.imagens.find((imagem) => imagem.categoria === "DETALHE")!;
      const falho: ComplementoFotografico = {
        id: "77777777-7777-4777-8777-777777777777", solicitacaoId: "66666666-6666-4666-8666-666666666666",
        imagemDetalheId: detalhe.id, ambienteId: vistoria.ambientes[0].id,
        origem: { imagemId: comDetalhe.imagens[0].id, indiceAchado: 0, analiseHash: "a".repeat(64) }, statusAnalise: "FALHOU",
        indicesAchadosRelacionados: [], limitacoes: [], dataCriacao: "2026-10-14T10:00:00Z",
      };
      const chamadas: string[] = [];
      await page.route(/\/api\/vistorias\/\d+\/complementos/, async (route) => {
        const pedido = route.request();
        const caminho = new URL(pedido.url()).pathname;
        if (pedido.method() === "GET") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([falho]) });
        chamadas.push(`${pedido.method()} ${caminho.split("/complementos/")[1]}`);
        if (caminho.endsWith("/reanalise")) return route.fulfill({ status: 202, contentType: "application/json", body: JSON.stringify({ ...falho, statusAnalise: "PENDENTE" }) });
        return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ...falho, dispensadoEm: "2026-10-14T12:00:00Z" }) });
      });
      await entrarNaJornada(page, session);
      await page.goto(`/imovel/${vistoria.id}/captura/${vistoria.ambientes[0].id}`);

      await expect(page.getByTestId(`resposta-${detalhe.id}`)).toContainText("Não consegui comparar", { timeout: 40_000 });
      await expect(page.getByRole("button", { name: "Comparar de novo" })).toBeEnabled();
      await page.getByRole("button", { name: "Continuar sem este esclarecimento" }).click();

      await expect(page.getByTestId(`resposta-${detalhe.id}`)).toContainText("Este ponto segue sem este esclarecimento");
      expect(chamadas).toEqual([`PUT ${falho.id}/dispensa`]);
      expect((await buscarVistoriaAudit(request, headers, vistoria.id)).status).toBe("EM_RASCUNHO");
      void submeterAudit;
    });
  });
});
