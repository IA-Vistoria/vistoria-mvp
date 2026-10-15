import test from "node:test";
import assert from "node:assert/strict";
import { coletar, detectarMime } from "./collect.mjs";

function apiFalsa({ achados = [], qualidade = "SUFICIENTE", status = "CONCLUIDA", falharUpload = false } = {}) {
  const chamadas = [];
  const fetchFn = async (url, opcoes = {}) => {
    chamadas.push(`${opcoes.method ?? "GET"} ${url.replace("http://x/api", "")}`);
    const json = (corpo, st = 200) => ({ ok: st < 400, status: st, json: async () => corpo });
    if (url.endsWith("/vistorias") && opcoes.method === "POST") return json({ id: 7, ambientes: [{ id: 70 }] }, 201);
    if (url.includes("/imagens?") && opcoes.method === "POST") return falharUpload ? json({}, 500) : json({ id: 700, imagens: [{ id: 700 }] });
    if (url.endsWith("/imagens/700/analise")) return json({ statusAnalise: status, qualidade, achados });
    return json({}, 404);
  };
  return { fetchFn, chamadas };
}
const rotulo = (extra = {}) => ({ id: "sala-01", arquivo: "sala-01.jpg", tipoAmbiente: "SALA", categoria: "VISAO_GERAL", expected: [{ category: "MOFO" }], ...extra });
const opcoes = (fetchFn) => ({ base: "http://x/api", token: "t", fetchFn, lerArquivo: async () => new Uint8Array([1, 2, 3]), esperar: async () => {}, agora: (() => { let t = 0; return () => (t += 250); })() });

test("coleta as previsões da API e mede a latência de cada foto", async () => {
  const { fetchFn, chamadas } = apiFalsa({ achados: [{ categoriaCodigo: "MOFO", confianca: "ALTA" }, { categoriaCodigo: "PINTURA", confianca: "BAIXA" }] });
  const { casos } = await coletar({ ...opcoes(fetchFn), rotulos: [rotulo()] });
  assert.equal(casos.length, 1);
  assert.deepEqual(casos[0].expected, [{ category: "MOFO" }]);
  assert.deepEqual(casos[0].predicted, [{ category: "MOFO" }]); // BAIXA confiança fica de fora por padrão
  assert.equal(casos[0].latencyMs, 250);
  assert.ok(chamadas.some((c) => c.startsWith("POST /vistorias")));
});

test("pode incluir achados de confiança baixa quando se quer medir tudo que o app guarda", async () => {
  const { fetchFn } = apiFalsa({ achados: [{ categoriaCodigo: "MOFO", confianca: "ALTA" }, { categoriaCodigo: "PINTURA", confianca: "BAIXA" }] });
  const { casos } = await coletar({ ...opcoes(fetchFn), rotulos: [rotulo()], incluirConfiancaBaixa: true });
  assert.deepEqual(casos[0].predicted.map((p) => p.category), ["MOFO", "PINTURA"]);
});

test("foto insuficiente vira abstenção, sem achados previstos", async () => {
  const { fetchFn } = apiFalsa({ qualidade: "INSUFICIENTE", achados: [] });
  const { casos } = await coletar({ ...opcoes(fetchFn), rotulos: [rotulo({ expected: [] })] });
  assert.equal(casos[0].abstencao, true);
  assert.deepEqual(casos[0].predicted, []);
});

test("falha do provedor é registrada como falha, não como foto limpa", async () => {
  const { fetchFn } = apiFalsa({ status: "FALHOU" });
  const { casos, falhas } = await coletar({ ...opcoes(fetchFn), rotulos: [rotulo()] });
  assert.equal(casos.length, 0);
  assert.deepEqual(falhas, [{ id: "sala-01", motivo: "análise FALHOU" }]);
});

test("falha de upload não derruba o lote e é listada", async () => {
  const { fetchFn } = apiFalsa({ falharUpload: true });
  const { casos, falhas } = await coletar({ ...opcoes(fetchFn), rotulos: [rotulo(), rotulo({ id: "sala-02" })] });
  assert.equal(casos.length, 0);
  assert.equal(falhas.length, 2);
  assert.match(falhas[0].motivo, /upload/i);
});

test("rejeita rótulo sem categoria esperada válida ou id repetido", async () => {
  const { fetchFn } = apiFalsa();
  await assert.rejects(coletar({ ...opcoes(fetchFn), rotulos: [rotulo({ expected: [{ category: "INVENTADA" }] })] }), /categoria/i);
  await assert.rejects(coletar({ ...opcoes(fetchFn), rotulos: [rotulo(), rotulo()] }), /repetido/i);
});

test("tempo esgotado esperando a análise vira falha com o motivo", async () => {
  const fetchFn = async (url, opcoes = {}) => {
    const json = (corpo) => ({ ok: true, status: 200, json: async () => corpo });
    if (url.endsWith("/vistorias")) return json({ id: 7, ambientes: [{ id: 70 }] });
    if (url.includes("/imagens?")) return json({ id: 700, imagens: [{ id: 700 }] });
    return json({ statusAnalise: "PROCESSANDO", achados: [] });
  };
  const { falhas } = await coletar({ ...opcoes(fetchFn), rotulos: [rotulo()], tentativas: 3 });
  assert.match(falhas[0].motivo, /tempo/i);
});

test("converte a área marcada da API para o formato do avaliador", async () => {
  const { fetchFn } = apiFalsa({ achados: [{ categoriaCodigo: "MOFO", confianca: "ALTA", areaMarcada: { x: 0.1, y: 0.2, largura: 0.3, altura: 0.4 } }] });
  const { casos } = await coletar({ ...opcoes(fetchFn), rotulos: [rotulo()] });
  assert.deepEqual(casos[0].predicted[0].box, { x: 0.1, y: 0.2, width: 0.3, height: 0.4 });
});

test("detecta o tipo da imagem pelos bytes, não pela extensão", () => {
  assert.equal(detectarMime(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0])), "image/png");
  assert.equal(detectarMime(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
  assert.equal(detectarMime(new Uint8Array([1, 2, 3])), "application/octet-stream");
});
