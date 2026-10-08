import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

test.use({ baseURL: process.env.E2E_FAILURE_BASE_URL ?? "http://127.0.0.1:8181" });

test("falha da borda IA persiste FALHA_IA e tela não mostra checklist", async ({ request, page }) => {
  const cadastro = await request.post("/api/auth/register", {
    data: {
      nome: "Falha IA E2E",
      email: `falha-${crypto.randomUUID()}@vistoria.test`,
      senha: "Senha-e2e-123",
    },
  });
  expect(cadastro.status()).toBe(201);
  const session = await cadastro.json();
  const headers = { Authorization: `Bearer ${session.token}` };
  const criacao = await request.post("/api/vistorias", {
    headers,
    data: { endereco: "Rua Falha, 1", tipoImovel: "APARTAMENTO", ambientes: [{ tipo: "SALA", nome: "Sala" }] },
  });
  expect(criacao.status()).toBe(201);
  const vistoria = await criacao.json();
  const upload = await request.post(`/api/vistorias/${vistoria.id}/imagens?ambienteId=${vistoria.ambientes[0].id}&categoria=VISAO_GERAL`, {
    headers,
    multipart: {
      file: {
        name: "ambiente.png",
        mimeType: "image/png",
        buffer: await readFile(resolve(process.cwd(), "../docs/spec/vini/design/prototype/assets/evidencia-sala-visao-geral.png")),
      },
    },
  });
  expect(upload.status()).toBe(200);
  const fotos = (await upload.json()).imagens.map((imagem: { id: number }) => imagem.id);
  const submissao = await request.post(`/api/vistorias/${vistoria.id}/submeter`, { headers });
  expect(submissao.status()).toBe(202);
  await expect.poll(async () => {
    const resposta = await request.get(`/api/vistorias/${vistoria.id}`, { headers });
    return (await resposta.json()).status;
  }, { timeout: 20_000 }).toBe("FALHA_IA");
  await page.goto("/login");
  await page.evaluate((value) => localStorage.setItem("vistoria.session", JSON.stringify(value)), session);
  await page.goto(`/imovel/${vistoria.id}/gerando`);
  await expect(page.getByRole("heading", { name: "Não deu certo desta vez" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tentar novamente" })).toBeVisible();
  const reenvio = page.waitForResponse((response) =>
    response.url().includes(`/api/vistorias/${vistoria.id}/submeter`)
    && response.request().method() === "POST");
  await page.getByRole("button", { name: "Tentar novamente" }).click();
  const respostaReenvio = await reenvio;
  expect(respostaReenvio.status()).toBe(202);
  expect(new URL(respostaReenvio.url()).searchParams.get("permitirParcial")).toBe("true");
  expect((await respostaReenvio.json()).imagens.map((imagem: { id: number }) => imagem.id)).toEqual(fotos);
  await expect(page.getByRole("heading", { name: "Não deu certo desta vez" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tentar novamente" })).toBeVisible();
});
