import { expect, test, type APIRequestContext } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { criarClienteAudit, criarVistoriaAudit, entrarNaJornada } from "./fixtures/vistoria-audit";

for (const viewport of [{ width: 360, height: 640 }, { width: 390, height: 844 }]) {
  test(`conversa ocupa ao menos 40% e checklist abre sem sobrepor o rodapé em ${viewport.width}x${viewport.height}`, async ({ page, request }, testInfo) => {
    await page.setViewportSize(viewport);
    const { session, headers } = await criarClienteAudit(request);
    const vistoria = await criarVistoriaAudit(request, headers);
    await entrarNaJornada(page, session);
    await page.goto(`/imovel/${vistoria.id}/captura/${vistoria.ambientes[0].id}`);
    await expect(page.getByTestId("room-checklist-bar")).toBeVisible();
    const medidas = await page.locator(".capture-screen").evaluate((screen) => {
      const chat = screen.querySelector<HTMLElement>(".chat")!.getBoundingClientRect();
      const footer = screen.querySelector<HTMLElement>(".capture-screen__footer")!.getBoundingClientRect();
      return { alturaChat: chat.height, alturaTela: innerHeight, fimChat: chat.bottom, inicioFooter: footer.top, fimFooter: footer.bottom };
    });
    expect(medidas.alturaChat).toBeGreaterThanOrEqual(medidas.alturaTela * 0.4);
    expect(medidas.fimChat).toBeLessThanOrEqual(medidas.inicioFooter + 1);
    expect(medidas.fimFooter).toBeLessThanOrEqual(medidas.alturaTela + 1);
    await testInfo.attach("geometria da captura", { body: JSON.stringify(medidas), contentType: "application/json" });
    await page.screenshot({ path: testInfo.outputPath(`captura-${viewport.width}x${viewport.height}.jpg`), type: "jpeg" });
    await page.getByRole("button", { name: "Ver checklist", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Checklist da Sala" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("listitem")).toHaveCount(6);
    await page.screenshot({ path: testInfo.outputPath(`checklist-${viewport.width}x${viewport.height}.jpg`), type: "jpeg" });
    await page.getByRole("button", { name: "Voltar à captura", exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Ver checklist", exact: true })).toBeFocused();
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(page.getByTestId("btn-captura-primario")).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("captura-desktop.jpg"), type: "jpeg" });
  });
}

async function cliente(request: APIRequestContext) {
  const email = `captura-${Date.now()}@vistoria.test`;
  const senha = "Senha-e2e-123";
  const cadastro = await request.post("/api/auth/register", {
    data: { nome: "Captura E2E", email, senha },
  });
  expect(cadastro.status()).toBe(201);
  return await cadastro.json();
}

test("imóvel, roteiro de três ambientes, upload real, bytes e reload", async ({ page, request }) => {
  const session = await cliente(request);
  const headers = { Authorization: `Bearer ${session.token}` };
  const ambientes = [
    { tipo: "SALA", nome: "Sala" },
    { tipo: "COZINHA", nome: "Cozinha" },
    { tipo: "BANHEIRO", nome: "Banheiro" },
  ];
  const criado = await request.post("/api/vistorias", {
    headers,
    data: { endereco: "Rua E2E, 123", tipoImovel: "APARTAMENTO", ambientes },
  });
  expect(criado.status()).toBe(201);
  const vistoria = await criado.json();
  expect(vistoria.ambientes).toHaveLength(3);

  const fixture = resolve(process.cwd(), "../docs/spec/vini/design/prototype/assets/evidencia-sala-visao-geral.png");
  const bytes = await readFile(fixture);
  let atualizado = vistoria;
  for (const ambiente of vistoria.ambientes) {
    const upload = await request.post(`/api/vistorias/${vistoria.id}/imagens?ambienteId=${ambiente.id}&categoria=VISAO_GERAL`, {
      headers,
      multipart: { file: { name: "visao-geral.png", mimeType: "image/png", buffer: bytes } },
    });
    expect(upload.status()).toBe(200);
    atualizado = await upload.json();
    const imagem = atualizado.imagens.find((item: { ambienteId: number }) => item.ambienteId === ambiente.id);
    expect(imagem).toBeTruthy();
    const conteudo = await request.get(`/api/vistorias/${vistoria.id}/imagens/${imagem.id}/conteudo`, { headers });
    expect(conteudo.status()).toBe(200);
    expect(conteudo.headers()["content-type"]).toContain("image/png");
    expect(Buffer.from(await conteudo.body()).equals(bytes)).toBe(true);
  }
  expect(atualizado.imagens).toHaveLength(3);

  const reenvio = await request.post(`/api/vistorias/${vistoria.id}/imagens?ambienteId=${vistoria.ambientes[0].id}&categoria=VISAO_GERAL`, {
    headers,
    multipart: { file: { name: "visao-geral.png", mimeType: "image/png", buffer: bytes } },
  });
  expect(reenvio.status()).toBe(200);
  const imagens = (await reenvio.json()).imagens as { id: number; ambienteId: number }[];
  expect(imagens).toHaveLength(4);

  const invalido = await request.post(`/api/vistorias/${vistoria.id}/imagens?ambienteId=${vistoria.ambientes[1].id}&categoria=VISAO_GERAL`, {
    headers,
    multipart: { file: { name: "invalido.txt", mimeType: "text/plain", buffer: Buffer.from("não é imagem") } },
  });
  expect([400, 415, 422]).toContain(invalido.status());

  let guias: { imagemId: number; ambienteId: number; texto: string }[] = [];
  await expect.poll(async () => {
    const encontradas: { imagemId: number; ambienteId: number; texto: string }[] = [];
    for (const imagem of imagens) {
      const resposta = await request.get(`/api/vistorias/${vistoria.id}/imagens/${imagem.id}/analise`, { headers });
      if (resposta.status() !== 200) return false;
      const analise = await resposta.json() as { statusAnalise: string; achados?: { mensagemGuiada?: string | null }[] };
      if (analise.statusAnalise !== "CONCLUIDA") return false;
      for (const achado of analise.achados ?? []) {
        const texto = achado.mensagemGuiada?.trim();
        if (texto) encontradas.push({ imagemId: imagem.id, ambienteId: imagem.ambienteId, texto });
      }
    }
    guias = encontradas;
    return guias.length > 0;
  }, { timeout: 10_000 }).toBe(true);
  // A etapa de detalhe só é alcançável quando a última visão geral do ambiente foi
  // aproveitada; uma análise insuficiente mais recente força a recaptura da visão geral.
  const ultimaImagemPorAmbiente = new Map<number, number>();
  for (const imagem of imagens) {
    ultimaImagemPorAmbiente.set(imagem.ambienteId, Math.max(imagem.id, ultimaImagemPorAmbiente.get(imagem.ambienteId) ?? 0));
  }
  const guiaNavegavel = guias.find((guia) => ultimaImagemPorAmbiente.get(guia.ambienteId) === guia.imagemId);
  if (!guiaNavegavel) throw new Error("Nenhuma guia em ambiente com a última visão geral aproveitada.");
  const ambienteComGuia = guiaNavegavel.ambienteId;
  const textosDoAmbiente = guias.filter((guia) => guia.ambienteId === ambienteComGuia).map((guia) => guia.texto);
  const fotosNoAmbiente = imagens.filter((imagem) => imagem.ambienteId === ambienteComGuia).length;

  await page.goto(`/login`);
  await page.evaluate((value) => localStorage.setItem("vistoria.session", JSON.stringify(value)), session);
  await page.goto(`/imovel/${vistoria.id}/captura/${ambienteComGuia}`);
  await expect(page.getByText(`Registre a visão geral do ambiente (${fotosNoAmbiente + 1} de 4), mostrando o espaço inteiro.`, { exact: true })).toBeVisible();
  for (const texto of textosDoAmbiente) await expect(page.getByText(texto, { exact: true })).toHaveCount(0);
  const pularDetalhes = page.getByRole("button", { name: "Ir para os detalhes" });
  await expect(pularDetalhes).toBeVisible({ timeout: 15_000 });
  await pularDetalhes.click();
  await expect(page.getByText(/^Agora fotografe /)).toBeVisible();
  await expect(page.locator("textarea")).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(/^Agora fotografe /)).toBeVisible();
  for (const texto of textosDoAmbiente) await expect(page.getByText(texto, { exact: true })).toHaveCount(0);
  await page.goto(`/imovel/${vistoria.id}/ambientes`);
  await expect(page).toHaveURL(new RegExp(`/imovel/${vistoria.id}/ambientes`));
  await page.reload();
  await expect(page).toHaveURL(new RegExp(`/imovel/${vistoria.id}/ambientes`));
  await expect(page.getByText("Sala")).toBeVisible({ timeout: 15_000 });
  const largura = await page.evaluate(() => ({ documento: document.documentElement.scrollWidth, viewport: innerWidth }));
  expect(largura.documento).toBeLessThanOrEqual(largura.viewport);
});

test("interface cadastra imóvel e envia foto pelo controle de arquivo", async ({ page, request }) => {
  const session = await cliente(request);
  await page.goto("/login");
  await page.evaluate((value) => localStorage.setItem("vistoria.session", JSON.stringify(value)), session);
  await page.goto("/imovel/novo");
  await page.getByRole("textbox", { name: "Endereço do imóvel" }).fill("Rua da Interface, 45");
  await expect(page.getByText("Planta", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Montar plano da vistoria" }).click();
  await expect(page).toHaveURL(/\/imovel\/\d+\/plano$/);
  const id = Number(page.url().match(/\/imovel\/(\d+)\/plano$/)?.[1]);
  expect(id).toBeGreaterThan(0);
  await page.getByRole("button", { name: /Começar vistoria com \d+ ambientes/ }).click();
  await expect(page).toHaveURL(new RegExp(`/imovel/${id}/ambientes$`));
  const headers = { Authorization: `Bearer ${session.token}` };
  const antes = await request.get(`/api/vistorias/${id}`, { headers });
  const vistoria = await antes.json();
  expect(vistoria.endereco).toBe("Rua da Interface, 45");
  expect(vistoria.ambientes.length).toBeGreaterThanOrEqual(3);
  // U02: entrar no ambiente nunca pede câmera; a orientação só aparece ao fotografar.
  await page.getByRole("button", { name: `Fotografar ${vistoria.ambientes[0].nome}` }).click();
  await expect(page).toHaveURL(new RegExp(`/imovel/${id}/captura/`));
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByTestId("gallery-input").setInputFiles(resolve(process.cwd(), "../docs/spec/vini/design/prototype/assets/evidencia-sala-visao-geral.png"));
  await expect(page.getByText("1 foto enviada")).toBeVisible();
  const depois = await request.get(`/api/vistorias/${id}`, { headers });
  const atualizada = await depois.json();
  expect(atualizada.imagens[0].ambienteId).toBe(vistoria.ambientes[0].id);
});

test("análise insuficiente orienta e reenvia uma nova visão geral pelo navegador", async ({ page, request }) => {
  const session = await cliente(request);
  const headers = { Authorization: `Bearer ${session.token}` };
  const criacao = await request.post("/api/vistorias", {
    headers,
    data: { endereco: "Rua Recaptura, 7", tipoImovel: "APARTAMENTO", ambientes: [{ tipo: "SALA", nome: "Sala" }] },
  });
  expect(criacao.status()).toBe(201);
  const vistoria = await criacao.json();
  const fixture = resolve(process.cwd(), "../docs/spec/vini/design/prototype/assets/evidencia-sala-visao-geral.png");
  const bytes = await readFile(fixture);
  // O provider mock alterna cenários pelo ID. Alinhar em outra vistoria evita
  // que a recaptura comece com 4 gerais e avance automaticamente aos detalhes.
  const apoio = await criarVistoriaAudit(request, headers, [{ tipo: "SALA", nome: "Sala" }], "Controle da fixture de recaptura");
  for (let tentativa = 0; tentativa < 4; tentativa++) {
    const padding = await request.post(`/api/vistorias/${apoio.id}/imagens?ambienteId=${apoio.ambientes[0].id}&categoria=VISAO_GERAL`, {
      headers,
      multipart: { file: { name: "controle.png", mimeType: "image/png", buffer: bytes } },
    });
    expect(padding.status()).toBe(200);
    const controle = await padding.json();
    if (controle.imagens.at(-1).id % 4 === 2) break;
  }
  let imagemId = 0;
  let quantidade = 0;
  for (let tentativa = 0; tentativa < 4; tentativa++) {
    const upload = await request.post(`/api/vistorias/${vistoria.id}/imagens?ambienteId=${vistoria.ambientes[0].id}&categoria=VISAO_GERAL`, {
      headers,
      multipart: { file: { name: "visao-geral.png", mimeType: "image/png", buffer: bytes } },
    });
    expect(upload.status()).toBe(200);
    const atualizada = await upload.json();
    quantidade = atualizada.imagens.length;
    imagemId = atualizada.imagens.at(-1).id;
    if (imagemId % 4 === 3) break;
  }
  expect(imagemId % 4).toBe(3);
  let orientacao = "";
  await expect.poll(async () => {
    const resposta = await request.get(`/api/vistorias/${vistoria.id}/imagens/${imagemId}/analise`, { headers });
    if (resposta.status() !== 200) return "pendente";
    const analise = await resposta.json();
    orientacao = analise.orientacaoNovaCaptura ?? "";
    return `${analise.statusAnalise}:${analise.qualidade}`;
  }, { timeout: 10_000 }).toBe("CONCLUIDA:INSUFICIENTE");
  expect(orientacao).toContain("Refaça a visão geral");

  await page.goto("/login");
  await page.evaluate((value) => localStorage.setItem("vistoria.session", JSON.stringify(value)), session);
  await page.goto(`/imovel/${vistoria.id}/captura/${vistoria.ambientes[0].id}`);
  await expect(page.getByText("Refaça a visão geral com a luz acesa, mostrando o ambiente inteiro e sem cortar paredes, piso e teto.", { exact: true })).toBeVisible();
  await expect(page.getByText(orientacao, { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Refazer visão geral" })).toBeVisible();
  await page.getByTestId("gallery-input").setInputFiles(fixture);
  let novaImagemId = 0;
  await expect.poll(async () => {
    const resposta = await request.get(`/api/vistorias/${vistoria.id}`, { headers });
    const atualizada = await resposta.json();
    if (atualizada.imagens.length !== quantidade + 1 || atualizada.imagens.at(-1).id === imagemId) return "pendente";
    novaImagemId = atualizada.imagens.at(-1).id;
    return atualizada.imagens.at(-1).categoria;
  }).toBe("VISAO_GERAL");
  await expect.poll(async () => {
    const resposta = await request.get(`/api/vistorias/${vistoria.id}/imagens/${novaImagemId}/analise`, { headers });
    const analise = await resposta.json();
    return `${analise.statusAnalise}:${analise.qualidade}`;
  }, { timeout: 10_000 }).toBe("CONCLUIDA:SUFICIENTE");
  // A análise aproveitada habilita o salto explícito para a etapa de detalhes (AC-14/19).
  const pularDetalhes = page.getByRole("button", { name: "Ir para os detalhes" });
  await expect(pularDetalhes).toBeVisible({ timeout: 15_000 });
  await pularDetalhes.click();
  await expect(page.getByRole("button", { name: /Tirar fotos de detalhe|Fotografar/ })).toBeVisible();
});

test("imóvel comercial escolhe os tipos de ambiente apenas no plano", async ({ page, request }) => {
  const session = await cliente(request);
  const headers = { Authorization: `Bearer ${session.token}` };
  await page.goto("/login");
  await page.evaluate((value) => localStorage.setItem("vistoria.session", JSON.stringify(value)), session);
  await page.goto("/imovel/novo");
  await page.getByRole("textbox", { name: "Endereço do imóvel" }).fill("Loja da Rua Central");
  await page.getByLabel("Tipo de imóvel").selectOption("COMERCIAL");
  await expect(page.getByRole("button", { name: "Adicionar Escritório" })).toHaveCount(0);
  await page.getByRole("button", { name: "Montar plano da vistoria" }).click();
  await expect(page).toHaveURL(/\/imovel\/\d+\/plano$/);
  const id = Number(page.url().match(/\/imovel\/(\d+)\/plano$/)?.[1]);
  expect(id).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Adicionar Escritório" }).click();
  await page.getByRole("button", { name: "Começar vistoria com 2 ambientes" }).click();
  await expect(page).toHaveURL(new RegExp(`/imovel/${id}/ambientes$`));
  const resposta = await request.get(`/api/vistorias/${id}`, { headers });
  expect(resposta.status()).toBe(200);
  const vistoria = await resposta.json();
  expect(vistoria.tipoImovel).toBe("COMERCIAL");
  expect(vistoria.ambientes.map(({ tipo, nome }: { tipo: string; nome: string }) => ({ tipo, nome }))).toEqual([
    { tipo: "OUTRO", nome: "Ambiente principal" },
    { tipo: "ESCRITORIO", nome: "Escritório" },
  ]);
});

test("captura móvel rola somente a conversa e mantém a câmera acessível", async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile-chromium", "A medida é específica da viewport móvel.");

  const session = await cliente(request);
  const headers = { Authorization: `Bearer ${session.token}` };
  const criacao = await request.post("/api/vistorias", {
    headers,
    data: { endereco: "Rua Chat Rolável, 44", tipoImovel: "APARTAMENTO", ambientes: [{ tipo: "SALA", nome: "Sala" }] },
  });
  expect(criacao.status()).toBe(201);
  const vistoria = await criacao.json();
  const fixture = resolve(process.cwd(), "../docs/spec/vini/design/prototype/assets/evidencia-sala-visao-geral.png");
  const bytes = await readFile(fixture);

  for (let indice = 0; indice < 8; indice += 1) {
    const upload = await request.post(`/api/vistorias/${vistoria.id}/imagens?ambienteId=${vistoria.ambientes[0].id}&categoria=VISAO_GERAL`, {
      headers,
      multipart: { file: { name: `visao-geral-${indice}.png`, mimeType: "image/png", buffer: bytes } },
    });
    expect(upload.status()).toBe(200);
  }

  await page.goto("/login");
  await page.evaluate((value) => localStorage.setItem("vistoria.session", JSON.stringify(value)), session);
  await page.goto(`/imovel/${vistoria.id}/captura/${vistoria.ambientes[0].id}`);
  await expect(page.getByTestId("btn-captura-primario")).toBeVisible();
  await expect(page.locator("[data-testid^='foto-']")).toHaveCount(8);

  const medidas = await page.locator(".capture-screen").evaluate((screen) => {
    const chat = screen.querySelector<HTMLElement>(".chat");
    const footer = screen.querySelector<HTMLElement>(".capture-screen__footer");
    const primary = screen.querySelector<HTMLElement>("[data-testid='btn-captura-primario']");
    if (!chat || !footer || !primary) throw new Error("Estrutura de captura não encontrada.");
    return {
      chatTemRolagem: chat.scrollHeight > chat.clientHeight,
      footerVisivel: footer.getBoundingClientRect().bottom <= window.innerHeight,
      cameraVisivel: primary.getBoundingClientRect().bottom <= window.innerHeight,
      semOverflowHorizontal: document.documentElement.scrollWidth <= window.innerWidth,
      semRolagemDaPagina: document.documentElement.scrollHeight <= window.innerHeight,
    };
  });

  expect(medidas).toEqual({
    chatTemRolagem: true,
    footerVisivel: true,
    cameraVisivel: true,
    semOverflowHorizontal: true,
    semRolagemDaPagina: true,
  });
});
