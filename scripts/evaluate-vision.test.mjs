import test from "node:test";
import assert from "node:assert/strict";
import { evaluateVision, intersectionOverUnion } from "./evaluate-vision.mjs";

test("separa acertos, falsos positivos e defeitos omitidos por ocorrência", () => {
  const report = evaluateVision([
    { id: "a", expected: [{ category: "TRINCA" }, { category: "MOFO" }],
      predicted: [{ category: "TRINCA" }, { category: "RISCO" }], latencyMs: 10, costUsd: 0.01 },
    { id: "b", expected: [], predicted: [{ category: "MOFO" }], latencyMs: 20 },
  ]);
  assert.equal(report.truePositive, 1);
  assert.equal(report.falsePositive, 2);
  assert.equal(report.falseNegative, 1);
  assert.equal(report.precision, 1 / 3);
  assert.equal(report.recall, 1 / 2);
  assert.equal(report.falsePositivePhotoRate, 1);
  assert.equal(report.latencyP95Ms, 20);
  assert.equal(report.costUsd, null); // custo parcial não aparenta custo total
});

test("não transforma conjunto vazio em qualidade perfeita", () => {
  const report = evaluateVision([]);
  assert.equal(report.precision, null);
  assert.equal(report.recall, null);
  assert.equal(report.photos, 0);
});

test("caixa em outra região conta como erro e duplicação não aumenta acertos", () => {
  const box = { x: 0, y: 0, width: 0.2, height: 0.2 };
  assert.equal(intersectionOverUnion(box, box), 1);
  assert.equal(intersectionOverUnion(box, { ...box, x: 0.8 }), 0);
  const report = evaluateVision([{ id: "a", expected: [{ category: "TRINCA", box }],
    predicted: [{ category: "TRINCA", box }, { category: "TRINCA", box }] }]);
  assert.equal(report.truePositive, 1);
  assert.equal(report.falsePositive, 1);
  assert.equal(report.falseNegative, 0);
});

test("rejeita identificadores repetidos e entradas inválidas", () => {
  const sample = { id: "a", expected: [], predicted: [] };
  assert.throws(() => evaluateVision([sample, sample]), /id/);
  assert.throws(() => evaluateVision([{ id: "a", expected: [], predicted: [{}] }]), /category/);
});
