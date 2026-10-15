import test from "node:test";
import assert from "node:assert/strict";
import { compararComBaseline, relatorioPorCategoria, taxaDeFalsaConfirmacao, paraMarkdown } from "./report.mjs";

const caso = (id, expected, predicted, extra = {}) => ({ id, expected: expected.map((category) => ({ category })), predicted: predicted.map((category) => ({ category })), ...extra });

test("separa precisão e recall por categoria de defeito", () => {
  const rel = relatorioPorCategoria([
    caso("1", ["MOFO", "FISSURA"], ["MOFO", "PINTURA"]),
    caso("2", ["MOFO"], ["MOFO"]),
    caso("3", [], ["MOFO"]),
  ]);
  assert.deepEqual(rel.MOFO, { truePositive: 2, falsePositive: 1, falseNegative: 0, expected: 2, precision: 2 / 3, recall: 1 });
  assert.equal(rel.FISSURA.recall, 0);
  assert.equal(rel.FISSURA.precision, null); // nunca previsto: precisão indefinida, não 100%
  assert.equal(rel.PINTURA.precision, 0);
});

test("falsa confirmação conta só fotos sem defeito esperado em que algo foi apontado", () => {
  const taxa = taxaDeFalsaConfirmacao([
    caso("limpa-1", [], []), caso("limpa-2", [], ["MOFO"]), caso("limpa-3", [], []), caso("limpa-4", [], ["PINTURA", "MOFO"]),
    caso("com-defeito", ["MOFO"], ["MOFO"]),
  ]);
  assert.deepEqual(taxa, { fotosLimpas: 4, comApontamento: 2, taxa: 0.5 });
});

test("sem fotos limpas a taxa é indefinida (não zero)", () => {
  assert.equal(taxaDeFalsaConfirmacao([caso("a", ["MOFO"], ["MOFO"])]).taxa, null);
});

const base = (falsa, recallMofo, suporteMofo = 10) => ({
  falsaConfirmacao: { taxa: falsa }, porCategoria: { MOFO: { recall: recallMofo, expected: suporteMofo }, TRINCA: { recall: 0.8, expected: 10 } },
});

test("aprova quando nada piorou além dos limites", () => {
  const r = compararComBaseline(base(0.10, 0.80), base(0.115, 0.76));
  assert.equal(r.ok, true);
  assert.deepEqual(r.violacoes, []);
});

test("reprova se a falsa confirmação subir mais de 2 pontos percentuais", () => {
  const r = compararComBaseline(base(0.10, 0.8), base(0.13, 0.8));
  assert.equal(r.ok, false);
  assert.match(r.violacoes[0], /falsa confirmação/i);
});

test("reprova queda de recall de categoria vigiada maior que 5 pontos, com suporte mínimo", () => {
  const r = compararComBaseline(base(0.1, 0.80), base(0.1, 0.70), { categoriasVigiadas: ["MOFO"] });
  assert.equal(r.ok, false);
  assert.match(r.violacoes[0], /MOFO/);
  const poucos = compararComBaseline(base(0.1, 0.80, 2), base(0.1, 0.30, 2), { categoriasVigiadas: ["MOFO"], suporteMinimo: 5 });
  assert.equal(poucos.ok, true); // amostra pequena demais para reprovar: vira aviso
  assert.match(poucos.avisos[0], /suporte/i);
});

test("baseline ausente não aprova nem reprova: pede para fixar", () => {
  const r = compararComBaseline(null, base(0.1, 0.8));
  assert.equal(r.ok, true);
  assert.match(r.avisos[0], /baseline/i);
});

test("markdown nunca afirma qualidade sem dados e lista as limitações", () => {
  const md = paraMarkdown({ fotos: 0, falsaConfirmacao: { fotosLimpas: 0, comApontamento: 0, taxa: null }, porCategoria: {}, provider: "mock" });
  assert.match(md, /sem fotos limpas/i);
  assert.match(md, /mock/);
  assert.match(md, /não mede qualidade real/i);
});
