import { expect, test, type APIRequestContext } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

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

  let guias: { ambienteId: number; texto: string }[] = [];
  await expect.poll(async () => {
    const encontradas: { ambienteId: number; texto: string }[] = [];
    for (const imagem of imagens) {
      const resposta = await request.get(`/api/vistorias/${vistoria.id}/imagens/${imagem.id}/analise`, { headers });
      if (resposta.status() !== 200) return false;
      const analise = await resposta.json() as { statusAnalise: string; achados?: { mensagemGuiada?: string | null }[] };
      if (analise.statusAnalise !== "CONCLUIDA") return false;
      for (const achado of analise.achados ?? []) {
        const texto = achado.mensagemGuiada?.trim();
        if (texto) encontradas.push({ ambienteId: imagem.ambienteId, texto });
      }
    }
    guias = encontradas;
    return guias.length > 0;
  }, { timeout: 10_000 }).toBe(true);
  const ambienteComGuia = guias[0].ambienteId;
  const textosDoAmbiente = guias.filter((guia) => guia.ambienteId === ambienteComGuia).map((guia) => guia.texto);

  await page.goto(`/login`);
  await page.evaluate((value) => localStorage.setItem("vistoria.session", JSON.stringify(value)), session);
  await page.goto(`/imovel/${vistoria.id}/captura/${ambienteComGuia}`);
  await expect.poll(async () => {
    for (const texto of textosDoAmbiente) {
      if (await page.getByText(texto, { exact: true }).isVisible()) return texto;
    }
    return "";
  }).not.toBe("");
  const textoExibido = (await Promise.all(textosDoAmbiente.map(async (texto) =>
    (await page.getByText(texto, { exact: true }).isVisible()) ? texto : ""))).find(Boolean);
  expect(textoExibido).toBeTruthy();
  await expect(page.locator("textarea")).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(textoExibido!, { exact: true })).toBeVisible();
  await page.goto(`/imovel/${vistoria.id}/ambientes`);
  await expect(page).toHaveURL(new RegExp(`/imovel/${vistoria.id}/ambientes`));
  await page.reload();
  await expect(page).toHaveURL(new RegExp(`/imovel/${vistoria.id}/ambientes`));
  await expect(page.getByText("Sala")).toBeVisible();
  const largura = await page.evaluate(() => ({ documento: document.documentElement.scrollWidth, viewport: innerWidth }));
  expect(largura.documento).toBeLessThanOrEqual(largura.viewport);
});

test("interface cadastra imóvel e envia foto pelo controle de arquivo", async ({ page, request }) => {
  const session = await cliente(request);
  await page.goto("/login");
  await page.evaluate((value) => localStorage.setItem("vistoria.session", JSON.stringify(value)), session);
  await page.goto("/imovel/novo");
  await page.getByRole("textbox", { name: "Imóvel" }).fill("Rua da Interface, 45");
  await page.getByRole("button", { name: "Criar vistoria" }).click();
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
  await page.getByRole("button", { name: `Fotografar ${vistoria.ambientes[0].nome}` }).click();
  await page.getByRole("button", { name: "Permitir câmera" }).click();
  await expect(page).toHaveURL(new RegExp(`/imovel/${id}/captura/`));
  await page.getByTestId("gallery-input").setInputFiles(resolve(process.cwd(), "../docs/spec/vini/design/prototype/assets/evidencia-sala-visao-geral.png"));
  await expect(page.getByText("1 foto enviada")).toBeVisible();
  const depois = await request.get(`/api/vistorias/${id}`, { headers });
  const atualizada = await depois.json();
  expect(atualizada.imagens[0].ambienteId).toBe(vistoria.ambientes[0].id);
});
