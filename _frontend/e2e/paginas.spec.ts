import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

test("as 14 páginas atuais têm estado navegável e promessas honestas", async ({ page, request }) => {
  const cadastro = await request.post("/api/auth/register", {
    data: { nome: "Páginas E2E", email: `paginas-${crypto.randomUUID()}@vistoria.test`, senha: "Senha-e2e-123" },
  });
  expect(cadastro.status()).toBe(201);
  const session = await cadastro.json();
  const headers = { Authorization: `Bearer ${session.token}` };
  const criacao = await request.post("/api/vistorias", {
    headers,
    data: { endereco: "Rua das páginas, 14", tipoImovel: "APARTAMENTO", ambientes: [{ tipo: "SALA", nome: "Sala" }] },
  });
  expect(criacao.status()).toBe(201);
  const vistoria = await criacao.json();
  await page.goto("/login");
  await page.evaluate((value) => localStorage.setItem("vistoria.session", JSON.stringify(value)), session);

  const rotas = [
    ["/login", /Vistoria com/, "login"],
    ["/register", /Crie sua conta/, "cadastro"],
    ["/onboarding", /Pular/, "onboarding"],
    ["/", /Oi, Páginas/, "home"],
    ["/perfil", /Perfil/, "perfil"],
    ["/relatorios", /Nenhum relatório ainda/, "relatórios vazios"],
    ["/imovel/novo", /Nova vistoria/, "novo imóvel"],
    [`/imovel/${vistoria.id}/plano`, /Comecei com .* ambientes/, "plano"],
    [`/imovel/${vistoria.id}/ambientes`, /Etapa 1 de 4/, "ambientes"],
    [`/imovel/${vistoria.id}/captura/${vistoria.ambientes[0].id}`, /Comece pela visão geral/, "captura"],
  ] as const;
  for (const [rota, texto, nome] of rotas) {
    await test.step(nome, async () => {
      await page.goto(rota);
      await expect(page.getByText(texto).first()).toBeVisible();
    });
  }

  const upload = await request.post(`/api/vistorias/${vistoria.id}/imagens?ambienteId=${vistoria.ambientes[0].id}&categoria=VISAO_GERAL`, {
    headers,
    multipart: { file: { name: "sala.png", mimeType: "image/png", buffer: await readFile(resolve(process.cwd(), "../docs/spec/vini/design/prototype/assets/evidencia-sala-visao-geral.png")) } },
  });
  expect(upload.status()).toBe(200);
  const submissao = await request.post(`/api/vistorias/${vistoria.id}/submeter`, { headers });
  expect(submissao.status()).toBe(202);
  await expect.poll(async () => {
    const resposta = await request.get(`/api/vistorias/${vistoria.id}`, { headers });
    return (await resposta.json()).status;
  }).toBe("REVISAO_PENDENTE");

  await test.step("gerando", async () => {
    await page.goto(`/imovel/${vistoria.id}/gerando`);
    await expect(page).toHaveURL(new RegExp(`/imovel/${vistoria.id}/checklist$`));
  });
  await test.step("checklist", async () => {
    await expect(page.getByText("Checklist da vistoria")).toBeVisible();
  });
  await test.step("verificação", async () => {
    await page.goto(`/imovel/${vistoria.id}/verificacao`);
    await expect(page.getByText(/Verificação guiada/).first()).toBeVisible();
  });
  await test.step("relatório", async () => {
    await page.goto(`/imovel/${vistoria.id}/relatorio`);
    await expect(page.getByRole("button", { name: "Revisar antes de finalizar" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Baixar PDF", exact: true }).last()).toBeVisible();
    await expect(page.getByRole("button", { name: "Baixar PDF", exact: true }).last()).toBeDisabled();
    await expect(page.getByText("Vistoria concluída")).toHaveCount(0);
  });
});
