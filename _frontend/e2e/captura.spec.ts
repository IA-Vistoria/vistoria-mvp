import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

async function cliente(request: any) {
  const email = `captura-${Date.now()}@vistoria.test`;
  const senha = "Senha-e2e-123";
  const cadastro = await request.post("/api/auth/register", {
    data: { nome: "Captura E2E", email, senha, perfil: "ROLE_CLIENTE" },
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
  const upload = await request.post(`/api/vistorias/${vistoria.id}/imagens?ambienteId=${vistoria.ambientes[0].id}&categoria=VISAO_GERAL`, {
    headers,
    multipart: { file: { name: "visao-geral.png", mimeType: "image/png", buffer: bytes } },
  });
  expect(upload.status()).toBe(200);
  const atualizado = await upload.json();
  expect(atualizado.imagens).toHaveLength(1);
  expect(atualizado.imagens[0].ambienteId).toBe(vistoria.ambientes[0].id);

  const imagemId = atualizado.imagens[0].imagemId ?? atualizado.imagens[0].id;
  expect(imagemId).toBeTruthy();
  const conteudo = await request.get(`/api/vistorias/${vistoria.id}/imagens/${imagemId}/conteudo`, { headers });
  expect(conteudo.status()).toBe(200);
  expect(conteudo.headers()["content-type"]).toContain("image/");
  expect((await conteudo.body()).length).toBe(bytes.length);

  const invalido = await request.post(`/api/vistorias/${vistoria.id}/imagens?ambienteId=${vistoria.ambientes[1].id}&categoria=VISAO_GERAL`, {
    headers,
    multipart: { file: { name: "invalido.txt", mimeType: "text/plain", buffer: Buffer.from("não é imagem") } },
  });
  expect([400, 415, 422]).toContain(invalido.status());

  await page.goto(`/login`);
  await page.evaluate((value) => localStorage.setItem("vistoria.session", JSON.stringify(value)), session);
  await page.goto(`/imovel/${vistoria.id}/ambientes`);
  await expect(page).toHaveURL(new RegExp(`/imovel/${vistoria.id}/ambientes`));
  await page.reload();
  await expect(page).toHaveURL(new RegExp(`/imovel/${vistoria.id}/ambientes`));
  await expect(page.getByText("Sala")).toBeVisible();
});
