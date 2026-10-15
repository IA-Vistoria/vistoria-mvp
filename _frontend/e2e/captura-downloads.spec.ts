import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { semComplementoFotografico } from "./fixtures/sem-complemento";

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

function imagem(id: number, categoria: string) {
  return { id, ambienteId: 1, ambienteNome: "Sala", categoria, protocoloItem: null, dataUpload: "2026-10-08T10:10:00",
    conteudoUrl: `/api/vistorias/21/imagens/${id}/conteudo`, statusAnalise: "CONCLUIDA" };
}

function vistoria(imagens: ReturnType<typeof imagem>[]) {
  return { id: 21, version: 1, clienteId: 1, status: "EM_RASCUNHO", endereco: "Rua de teste, 21", tipoImovel: "APARTAMENTO",
    ambientes: [{ id: 1, tipo: "SALA", nome: "Sala", ordem: 0 }], dataCriacao: "2026-10-08T10:00:00", dataConclusao: null,
    imagens, analiseIa: null, manifestacoes: [] };
}

async function abrirCapturaComTresFotos(page: Page) {
  await semComplementoFotografico(page);
  const foto = await readFile(resolve(process.cwd(), "../docs/spec/vini/design/prototype/assets/evidencia-sala-visao-geral.png"));
  const imagens = [201, 202, 203].map((id) => imagem(id, "VISAO_GERAL"));
  const requisicoes = { conteudo: 0, analise: 0 };
  await page.route("**/api/vistorias/21", (route) => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify(vistoria(imagens)),
  }));
  await page.route((url) => url.pathname === "/api/vistorias/21/imagens", (route) => {
    const categoria = new URL(route.request().url()).searchParams.get("categoria") ?? "DETALHE";
    imagens.push(imagem(201 + imagens.length, categoria));
    return route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify(vistoria(imagens)) });
  });
  await page.route("**/api/vistorias/21/ambientes/1/analises", (route) => {
    requisicoes.analise += 1;
    return route.fulfill({ status: 200, contentType: "application/json",
      body: JSON.stringify(imagens.map((item) => ({ imagemId: item.id, analise: { statusAnalise: "CONCLUIDA",
        resumoGeral: "Parede e piso visíveis.", qualidade: "SUFICIENTE", orientacaoNovaCaptura: null, achados: [] } }))) });
  });
  await page.route("**/api/vistorias/21/imagens/*/conteudo", (route) => {
    requisicoes.conteudo += 1;
    return route.fulfill({ status: 200, contentType: "image/png", body: foto });
  });
  await page.goto("/login");
  await page.evaluate(() => localStorage.setItem("vistoria.session", JSON.stringify({
    token: "token-de-teste", tipo: "Bearer", usuarioId: 1, nome: "Carla Dias", perfil: "ROLE_CLIENTE",
  })));
  await page.goto("/imovel/21/captura/1");
  for (const indice of [1, 2, 3]) {
    await expect(page.getByRole("img", { name: `Foto ${indice} da sala` })).toBeVisible();
  }
  return { foto, requisicoes };
}

async function enviarTresFotos(page: Page, foto: Buffer) {
  await page.getByTestId("gallery-input").setInputFiles([1, 2, 3].map((n) => ({
    name: `detalhe-${n}.png`, mimeType: "image/png", buffer: foto,
  })));
  await expect(page.getByRole("img", { name: "Foto 6 da sala" })).toBeVisible();
  await expect(page.getByText("Enviando fotos…")).toHaveCount(0);
  // Margem para qualquer download ou consulta atrasada aparecer na contagem.
  await page.waitForTimeout(1000);
}

test("abrir com 3 fotos e enviar 3 baixa o conteúdo só das 3 já existentes", async ({ page }) => {
  const { foto, requisicoes } = await abrirCapturaComTresFotos(page);

  await enviarTresFotos(page, foto);

  expect(requisicoes.conteudo).toBe(3);
});

async function analiseConcluida(page: Page, id: number) {
  await expect(page.getByTestId(`foto-${id}`).getByRole("status")).toHaveText("Análise concluída");
}

test("abrir com 3 análises concluídas e enviar 3 consulta uma vez por lote", async ({ page }) => {
  const { foto, requisicoes } = await abrirCapturaComTresFotos(page);
  for (const id of [201, 202, 203]) await analiseConcluida(page, id);
  expect(requisicoes.analise).toBe(1);

  // Uma foto por vez: cada mudança no lote inicia uma consulta sequencial do ambiente.
  for (const id of [204, 205, 206]) {
    await page.getByTestId("gallery-input").setInputFiles({ name: `detalhe-${id}.png`, mimeType: "image/png", buffer: foto });
    await analiseConcluida(page, id);
  }
  await page.waitForTimeout(1000);

  expect(requisicoes.analise).toBe(4);
});

function extrairDimensoesJpeg(buffer: Buffer): { largura: number; altura: number } {
  let offset = 2;
  while (offset + 4 < buffer.length) {
    if (buffer[offset] !== 0xff) {
      offset++;
      continue;
    }
    const marker = buffer[offset + 1];
    if (marker === 0xff || marker === 0x00) {
      offset++;
      continue;
    }
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      const altura = buffer.readUInt16BE(offset + 5);
      const largura = buffer.readUInt16BE(offset + 7);
      return { largura, altura };
    }
    const tamanho = buffer.readUInt16BE(offset + 2);
    offset += 2 + tamanho;
  }
  throw new Error("Não foi possível encontrar as dimensões no cabeçalho do JPEG.");
}

test("reduz foto grande para jpeg com lado maior de no máximo 2048px antes do envio", async ({ page }) => {
  await semComplementoFotografico(page);
  let corpoEnviado: Buffer | null = null;
  const imagens = [imagem(201, "VISAO_GERAL")];

  await page.route("**/api/vistorias/21", (route) => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify(vistoria(imagens)),
  }));
  await page.route((url) => url.pathname === "/api/vistorias/21/imagens", (route) => {
    if (route.request().method() === "POST") {
      corpoEnviado = route.request().postDataBuffer();
      const categoria = new URL(route.request().url()).searchParams.get("categoria") ?? "DETALHE";
      imagens.push(imagem(202, categoria));
      return route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify(vistoria(imagens)) });
    }
    return route.fallback();
  });
  await page.route("**/api/vistorias/21/ambientes/1/analises", (route) => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify(imagens.map((item) => ({ imagemId: item.id, analise: { statusAnalise: "CONCLUIDA",
      resumoGeral: "Parede visível.", qualidade: "SUFICIENTE", achados: [] } }))),
  }));
  await page.route("**/api/vistorias/21/imagens/*/conteudo", (route) => route.fulfill({
    status: 200, contentType: "image/png", body: Buffer.from([]),
  }));

  await page.goto("/login");
  await page.evaluate(() => localStorage.setItem("vistoria.session", JSON.stringify({
    token: "token-de-teste", tipo: "Bearer", usuarioId: 1, nome: "Carla Dias", perfil: "ROLE_CLIENTE",
  })));
  await page.goto("/imovel/21/captura/1");
  await expect(page.getByRole("button", { name: "Escolher da galeria" })).toBeVisible();

  // Gera uma imagem PNG 4000x3000 no browser com conteúdo variado
  const pngBase64 = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 4000;
    canvas.height = 3000;
    const ctx = canvas.getContext("2d")!;
    const grad = ctx.createLinearGradient(0, 0, 4000, 3000);
    grad.addColorStop(0, "navy");
    grad.addColorStop(0.5, "darkgreen");
    grad.addColorStop(1, "crimson");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4000, 3000);
    for (let i = 0; i < 50; i++) {
      ctx.fillStyle = i % 2 === 0 ? "white" : "gold";
      ctx.fillRect((i * 79) % 4000, (i * 61) % 3000, 200, 150);
    }
    const blob = await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b!), "image/png"));
    const reader = new FileReader();
    return new Promise<string>((resolve) => {
      reader.onloadend = () => resolve(reader.result as string);
      reader.readAsDataURL(blob);
    });
  });

  const originalPngBuffer = Buffer.from(pngBase64.replace(/^data:image\/png;base64,/, ""), "base64");
  expect(originalPngBuffer.length).toBeGreaterThan(100_000);

  await page.getByTestId("gallery-input").setInputFiles({
    name: "teste-grande.png",
    mimeType: "image/png",
    buffer: originalPngBuffer,
  });

  await expect(page.getByRole("img", { name: "Foto 2 da sala" })).toBeVisible();
  await expect(page.getByText("Enviando fotos…")).toHaveCount(0);

  expect(corpoEnviado).not.toBeNull();
  const corpo = corpoEnviado!;

  // Confere que o multipart enviou um JPEG com o nome normalizado
  const corpoStr = corpo.toString("latin1");
  expect(corpoStr).toContain("Content-Type: image/jpeg");
  expect(corpoStr).toContain('filename="teste-grande.jpg"');

  // Extrai o conteúdo do arquivo JPEG enviado
  const inicioJpeg = corpo.indexOf(Buffer.from([0xff, 0xd8, 0xff]));
  expect(inicioJpeg).toBeGreaterThanOrEqual(0);
  const fimJpeg = corpo.lastIndexOf(Buffer.from([0xff, 0xd9]));
  expect(fimJpeg).toBeGreaterThan(inicioJpeg);
  const jpegBuffer = corpo.subarray(inicioJpeg, fimJpeg + 2);

  // Confere que a foto chegou como JPEG
  expect(jpegBuffer[0]).toBe(0xff);
  expect(jpegBuffer[1]).toBe(0xd8);

  // Confere que o lado maior tem no máximo 2048 px
  const { largura, altura } = extrairDimensoesJpeg(jpegBuffer);
  const ladoMaior = Math.max(largura, altura);
  expect(ladoMaior).toBeLessThanOrEqual(2048);
  expect(largura).toBe(2048);
  expect(altura).toBe(1536);

  // Confere que o corpo enviado é menor que o arquivo original
  expect(jpegBuffer.length).toBeLessThan(originalPngBuffer.length);
});

