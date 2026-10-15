import { expect, test } from "@playwright/test";
import { criarClienteAudit, criarJornadaAudit, criarVistoriaAudit, entrarNaJornada, enviarFotoAudit, FOTO_AUDIT } from "./fixtures/vistoria-audit";

test("fixtures exercitam rascunho, parcial, decisões e PDF persistido sem provider real", async ({ request }) => {
  const jornada = await criarJornadaAudit(request);
  expect(jornada.rascunho.status).toBe("EM_RASCUNHO");
  expect(jornada.rascunho.imagens).toHaveLength(0);
  expect(jornada.parcial.status).toBe("REVISAO_PENDENTE");
  expect(jornada.parcial.ambientes).toHaveLength(3);
  expect(jornada.parcial.imagens).toHaveLength(4);
  expect(jornada.parcial.analiseIa?.execucao?.provider).toBe("mock");
  expect(jornada.parcial.analiseIa?.imagens.some((foto) => foto.qualidade?.nivel === "INSUFICIENTE")).toBe(true);
  expect(jornada.parcial.analiseIa?.imagens.some((foto) => foto.qualidade?.nivel === "SUFICIENTE")).toBe(true);
  expect(jornada.parcial.manifestacoes.some((resposta) => resposta.contexto === "Não consigo avaliar agora no local.")).toBe(true);
  expect(jornada.relatorio.status).toBe("RELATORIO_DISPONIVEL");
  expect(jornada.relatorio.imagens).toHaveLength(8);
  const pdf = await request.get(`/api/vistorias/${jornada.relatorio.id}/relatorio/pdf`, { headers: jornada.headers });
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toContain("application/pdf");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
});

test("fixture de detalhes preserva alvos distintos e permite evidência sem alvo", async ({ request }) => {
  const { headers } = await criarClienteAudit(request);
  const vistoria = await criarVistoriaAudit(request, headers);
  let atual = await enviarFotoAudit(request, headers, vistoria, vistoria.ambientes[0].id);
  atual = await enviarFotoAudit(request, headers, atual, vistoria.ambientes[0].id, "DETALHE", "PISO_RODAPE");
  atual = await enviarFotoAudit(request, headers, atual, vistoria.ambientes[0].id, "DETALHE", "JANELA_ESQUADRIA");
  atual = await enviarFotoAudit(request, headers, atual, vistoria.ambientes[0].id, "DETALHE");
  expect(atual.imagens.map((foto) => foto.categoria)).toEqual(["VISAO_GERAL", "DETALHE", "DETALHE", "DETALHE"]);
  expect(atual.imagens.map((foto) => foto.elementoAlvo ?? null)).toEqual([null, "PISO_RODAPE", "JANELA_ESQUADRIA", null]);
});

test("as 18 rotas possuem ponto de entrada visível no estado adequado", async ({ page, request }) => {
  const jornada = await criarJornadaAudit(request);
  await entrarNaJornada(page, jornada.session);
  const rotas = [
    ["/login", /Vistoria com/], ["/register", /Crie sua conta/],
    ["/recuperar-senha", /Recuperar/], ["/reset-password", /nova senha|Link inválido/],
    ["/onboarding", /Pular/], ["/", /Oi, Cliente/],
    ["/perfil", /Perfil/], ["/relatorios", /Relatórios/],
    ["/ajuda", /Como funciona/], ["/privacidade", /Política de Privacidade/],
    ["/imovel/novo", /Nova vistoria/],
    [`/imovel/${jornada.rascunho.id}/plano`, /Comecei com .* ambientes/],
    [`/imovel/${jornada.rascunho.id}/ambientes`, /Etapa 1 de 4/],
    [`/imovel/${jornada.rascunho.id}/captura/${jornada.rascunho.ambientes[0].id}`, /Comece pela visão geral/],
    [`/imovel/${jornada.parcial.id}/gerando`, /Checklist da vistoria/],
    [`/imovel/${jornada.parcial.id}/checklist`, /Checklist da vistoria/],
    [`/imovel/${jornada.parcial.id}/verificacao`, /Verificação guiada/],
    [`/imovel/${jornada.relatorio.id}/relatorio`, /Relatório pronto/],
  ] as const;
  expect(rotas).toHaveLength(18);
  for (const [rota, texto] of rotas) {
    await test.step(rota, async () => {
      await page.goto(rota);
      await expect(page.getByText(texto).first()).toBeVisible({ timeout: 15_000 });
      await expect(page.getByText("Application error")).toHaveCount(0);
    });
  }
});

test("captura real começa com uma foto e preserva o ambiente após recarga", async ({ page, request }) => {
  const jornada = await criarJornadaAudit(request);
  await entrarNaJornada(page, jornada.session);
  const rota = `/imovel/${jornada.rascunho.id}/captura/${jornada.rascunho.ambientes[0].id}`;
  await page.goto(rota);
  await page.getByTestId("gallery-input").setInputFiles(FOTO_AUDIT);
  await expect(page.getByText("1 foto enviada", { exact: false })).toBeVisible();
  await page.reload();
  await expect(page.getByText("1 foto enviada", { exact: false })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`${rota}$`));
  await expect(page.getByTestId("btn-captura-primario")).toBeVisible();
});

test("retoma a etapa de detalhes a partir das fotos persistidas sem preferência local", async ({ page, request }) => {
  const { session, headers } = await criarClienteAudit(request);
  let vistoria = await criarVistoriaAudit(request, headers);
  const ambienteId = vistoria.ambientes[0].id;
  vistoria = await enviarFotoAudit(request, headers, vistoria, ambienteId);
  // Evita apenas o cenário insuficiente do mock; mantém menos de quatro gerais.
  if (vistoria.imagens.at(-1)!.id % 4 === 3) vistoria = await enviarFotoAudit(request, headers, vistoria, ambienteId);
  vistoria = await enviarFotoAudit(request, headers, vistoria, ambienteId, "DETALHE", "PISO_RODAPE");
  const foto = vistoria.imagens.at(-1)!;
  await expect.poll(async () => {
    const resposta = await request.get(`/api/vistorias/${vistoria.id}/imagens/${foto.id}/analise`, { headers });
    return (await resposta.json()).statusAnalise;
  }).toBe("CONCLUIDA");
  await entrarNaJornada(page, session);
  await page.goto(`/imovel/${vistoria.id}/captura/${ambienteId}`);
  await expect(page.getByTestId(`foto-${foto.id}`)).toBeVisible();
  await expect(page.getByTestId("btn-captura-primario")).toHaveText(/^Fotografar /);
  await expect(page.getByRole("button", { name: "Pular para os detalhes", exact: true })).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("btn-captura-primario")).toHaveText(/^Fotografar /);
  await expect(page.getByRole("button", { name: /Tirar visão geral/ })).toHaveCount(0);
});

test("mudar o alvo preserva o resultado histórico da foto de detalhe", async ({ page, request }) => {
  const { session, headers } = await criarClienteAudit(request);
  let vistoria = await criarVistoriaAudit(request, headers);
  const ambienteId = vistoria.ambientes[0].id;
  for (let i = 0; i < 4; i++) vistoria = await enviarFotoAudit(request, headers, vistoria, ambienteId);
  // Mock determinístico: a última geral insuficiente pede recaptura; o cenário
  // de histórico começa com a visão geral suficiente, sem alterar a regra real.
  if (vistoria.imagens.at(-1)!.id % 4 === 3) vistoria = await enviarFotoAudit(request, headers, vistoria, ambienteId);
  vistoria = await enviarFotoAudit(request, headers, vistoria, ambienteId, "DETALHE", "PISO_RODAPE");
  if (vistoria.imagens.at(-1)!.id % 4 === 3) vistoria = await enviarFotoAudit(request, headers, vistoria, ambienteId, "DETALHE", "PISO_RODAPE");
  const foto = vistoria.imagens.at(-1)!;
  await expect.poll(async () => {
    const resposta = await request.get(`/api/vistorias/${vistoria.id}/imagens/${foto.id}/analise`, { headers });
    return (await resposta.json()).qualidade;
  }).toBe("SUFICIENTE");
  await entrarNaJornada(page, session);
  await page.goto(`/imovel/${vistoria.id}/captura/${ambienteId}`);
  const resultado = page.getByTestId(`resposta-${foto.id}`);
  await expect(resultado).toContainText("Marquei piso e rodapé no checklist.");
  const antes = await resultado.textContent();
  await page.getByRole("button", { name: "Ver checklist", exact: true }).click();
  await page.getByRole("button", { name: /Selecionar porta para fotografar/ }).click();
  await expect(page.getByRole("button", { name: "Fotografar porta", exact: true })).toBeVisible();
  await expect(resultado).toHaveText(antes!);
  await expect(resultado).not.toContainText("Próximo:");
});

test("rever resposta pelo checklist mostra a decisão persistida, sobrevive à recarga e cancela sem enviar", async ({ page, request }) => {
  const jornada = await criarJornadaAudit(request);
  await entrarNaJornada(page, jornada.session);
  await page.goto(`/imovel/${jornada.parcial.id}/checklist`);
  const rever = page.getByRole("link", { name: /^Rever resposta:/ }).first();
  await expect(rever).toBeVisible();
  await rever.click();
  await expect(page).toHaveURL(/\/verificacao\?apontamento=/);
  await expect(page.getByText(/^Resposta registrada: /)).toBeVisible();

  await page.reload();
  await expect(page.getByText(/^Resposta registrada: /)).toBeVisible();

  let revisoes = 0;
  page.on("request", (req) => { if (req.url().includes("/revisao") && req.method() !== "GET") revisoes += 1; });
  const outra = page.getByRole("button", { name: /Mais contexto|Outra observação/ }).first();
  await expect(outra).toBeEnabled({ timeout: 15_000 });
  await outra.click();
  await page.getByLabel("Sua observação").fill("rascunho que não deve ir");
  await page.getByRole("button", { name: "Cancelar" }).click();
  await expect(page.getByLabel("Sua observação")).toHaveCount(0);
  await expect(outra).toBeFocused();
  expect(revisoes).toBe(0);
});

test("ID de apontamento inexistente oferece volta ao checklist", async ({ page, request }) => {
  const jornada = await criarJornadaAudit(request);
  await entrarNaJornada(page, jornada.session);
  await page.goto(`/imovel/${jornada.parcial.id}/verificacao?apontamento=nao-existe`);
  await expect(page.getByText("Este apontamento não foi encontrado nesta vistoria.")).toBeVisible();
  await page.getByRole("button", { name: "Voltar ao checklist" }).click();
  await expect(page).toHaveURL(new RegExp(`/imovel/${jornada.parcial.id}/checklist$`));
});

test("fechamento parcial mostra lacunas, cancela sem formalizar e exige ciência para finalizar", async ({ page, request }) => {
  const { session, headers } = await criarClienteAudit(request);
  let parcial = await criarVistoriaAudit(request, headers, [
    { tipo: "SALA", nome: "Sala" }, { tipo: "COZINHA", nome: "Cozinha sem fotos" },
  ], "Rua do Fechamento E2E, 9");
  for (let i = 0; i < 4; i++) parcial = await enviarFotoAudit(request, headers, parcial, parcial.ambientes[0].id);
  const submetida = await request.post(`/api/vistorias/${parcial.id}/submeter?permitirParcial=true`, { headers });
  expect(submetida.status()).toBe(202);
  await expect.poll(async () => (await (await request.get(`/api/vistorias/${parcial.id}`, { headers })).json()).status, { timeout: 25_000 })
    .toBe("REVISAO_PENDENTE");
  parcial = await (await request.get(`/api/vistorias/${parcial.id}`, { headers })).json();
  for (const imagem of parcial.analiseIa?.imagens ?? []) {
    for (const achado of imagem.achados) {
      const resposta = await request.put(`/api/vistorias/${parcial.id}/revisao`, {
        headers, data: { imagemId: imagem.imagemId, indiceAchado: achado.indice, decisao: "CONTEXTO_ADICIONAL", contexto: "Não consigo avaliar agora no local." },
      });
      expect(resposta.status()).toBe(200);
    }
  }
  await entrarNaJornada(page, session);
  await page.goto(`/imovel/${parcial.id}/relatorio`);
  await page.getByRole("button", { name: "Revisar antes de finalizar" }).click();
  await expect(page).toHaveURL(new RegExp(`/imovel/${parcial.id}/checklist$`));
  expect((await (await request.get(`/api/vistorias/${parcial.id}`, { headers })).json()).status).toBe("REVISAO_PENDENTE");
  await expect(page.getByText("Respostas registradas", { exact: true })).toBeVisible();
  await expect(page.getByText("Tudo conferido")).toHaveCount(0);

  await page.getByRole("button", { name: "Finalizar vistoria" }).click();
  const dialog = page.getByRole("dialog", { name: "Revisar antes de finalizar" });
  await expect(dialog).toContainText("Cozinha sem fotos sem fotos");
  await expect(dialog).toContainText("não avaliado");
  await expect(dialog).toContainText("Depois de gerar o relatório parcial, ele não pode ser alterado.");
  await expect(dialog.getByRole("button", { name: "Voltar ao checklist" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("checkbox")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(dialog.getByRole("button", { name: "Voltar ao checklist" })).toBeFocused();
  await dialog.getByRole("button", { name: "Voltar ao checklist" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Finalizar vistoria", exact: true })).toBeFocused();
  expect((await (await request.get(`/api/vistorias/${parcial.id}`, { headers })).json()).status).toBe("REVISAO_PENDENTE");

  await page.getByRole("button", { name: "Finalizar vistoria" }).click();
  const finalizar = dialog.getByRole("button", { name: "Gerar relatório parcial" });
  await expect(finalizar).toBeDisabled();
  await dialog.getByRole("checkbox", { name: /Entendo que o relatório ficará parcial/ }).check();
  await finalizar.click();
  await expect(page).toHaveURL(new RegExp(`/imovel/${parcial.id}/relatorio$`));
  await expect(page.getByText("Não avaliado por você").first()).toBeVisible();
});

test("rascunho aberto em gerando volta aos ambientes sem submeter", async ({ page, request }) => {
  const jornada = await criarJornadaAudit(request);
  await entrarNaJornada(page, jornada.session);
  await page.goto(`/imovel/${jornada.rascunho.id}/gerando`);
  await expect(page).toHaveURL(new RegExp(`/imovel/${jornada.rascunho.id}/ambientes$`));
  const atual = await (await request.get(`/api/vistorias/${jornada.rascunho.id}`, { headers: jornada.headers })).json();
  expect(atual.status).toBe("EM_RASCUNHO");
});
