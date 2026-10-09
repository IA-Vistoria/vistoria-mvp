import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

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
  await page.route("**/api/vistorias/21/imagens/*/analise", (route) => {
    requisicoes.analise += 1;
    return route.fulfill({ status: 200, contentType: "application/json",
      body: JSON.stringify({ statusAnalise: "CONCLUIDA", resumoGeral: "Parede e piso visíveis.", qualidade: "SUFICIENTE",
        orientacaoNovaCaptura: null, achados: [] }) });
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

test("abrir com 3 análises concluídas e enviar 3 consulta 3 vezes no início e 1 vez por foto nova", async ({ page }) => {
  const { foto, requisicoes } = await abrirCapturaComTresFotos(page);
  for (const id of [201, 202, 203]) await analiseConcluida(page, id);
  expect(requisicoes.analise).toBe(3);

  // Uma foto por vez: só a análise já terminada tem a garantia de não ser consultada de novo.
  for (const id of [204, 205, 206]) {
    await page.getByTestId("gallery-input").setInputFiles({ name: `detalhe-${id}.png`, mimeType: "image/png", buffer: foto });
    await analiseConcluida(page, id);
  }
  await page.waitForTimeout(1000);

  expect(requisicoes.analise).toBe(6);
});
