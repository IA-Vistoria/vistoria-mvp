import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

function validateBox(box) {
  if (!box || ![box.x, box.y, box.width, box.height].every(Number.isFinite)
      || box.x < 0 || box.y < 0 || box.width <= 0 || box.height <= 0
      || box.x + box.width > 1 || box.y + box.height > 1) throw new Error("box normalizada inválida");
}

export function intersectionOverUnion(a, b) {
  validateBox(a); validateBox(b);
  const intersection = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
    * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  return intersection / (a.width * a.height + b.width * b.height - intersection);
}

function validateFindings(findings) {
  if (!Array.isArray(findings) || findings.length > 100) throw new Error("lista de achados inválida");
  for (const finding of findings) {
    if (typeof finding?.category !== "string" || !finding.category.trim()) throw new Error("category obrigatória");
    if (finding.box != null) validateBox(finding.box);
  }
}

export function evaluateVision(cases) {
  if (!Array.isArray(cases)) throw new Error("cases deve ser uma lista");
  const ids = new Set(), latencies = [], costs = [];
  let truePositive = 0, falsePositive = 0, falseNegative = 0, falsePositivePhotos = 0;
  for (const sample of cases) {
    if (typeof sample.id !== "string" || !sample.id || ids.has(sample.id)) throw new Error("id obrigatório e único");
    ids.add(sample.id);
    validateFindings(sample.expected); validateFindings(sample.predicted);
    for (const field of ["latencyMs", "costUsd"]) {
      if (sample[field] != null && (!Number.isFinite(sample[field]) || sample[field] < 0)) throw new Error(`${field} inválido`);
    }
    const used = new Set();
    let matched = 0;
    for (const predicted of sample.predicted) {
      let best = -1, bestScore = -1;
      sample.expected.forEach((expected, index) => {
        if (used.has(index) || expected.category !== predicted.category) return;
        const score = expected.box == null ? 1 : predicted.box == null ? 0 : intersectionOverUnion(expected.box, predicted.box);
        if (score >= 0.5 && score > bestScore) { best = index; bestScore = score; }
      });
      if (best >= 0) { used.add(best); matched++; }
    }
    const fp = sample.predicted.length - matched;
    truePositive += matched; falsePositive += fp; falseNegative += sample.expected.length - matched;
    if (fp > 0) falsePositivePhotos++;
    if (sample.latencyMs != null) latencies.push(sample.latencyMs);
    if (sample.costUsd != null) costs.push(sample.costUsd);
  }
  latencies.sort((a, b) => a - b);
  const precision = truePositive + falsePositive === 0 ? null : truePositive / (truePositive + falsePositive);
  const recall = truePositive + falseNegative === 0 ? null : truePositive / (truePositive + falseNegative);
  return {
    photos: cases.length, truePositive, falsePositive, falseNegative, precision, recall,
    falsePositivePhotoRate: cases.length === 0 ? null : falsePositivePhotos / cases.length,
    latencyP95Ms: latencies.length === cases.length && latencies.length > 0
      ? latencies[Math.ceil(latencies.length * 0.95) - 1] : null,
    costUsd: costs.length === cases.length && costs.length > 0 ? costs.reduce((sum, cost) => sum + cost, 0) : null,
    note: "Avaliação offline de previsões fornecidas; não mede qualidade real sem fotos e rótulos humanos representativos.",
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (!process.argv[2]) throw new Error("Uso: node scripts/evaluate-vision.mjs arquivo.json");
    const input = JSON.parse(readFileSync(process.argv[2], "utf8"));
    process.stdout.write(`${JSON.stringify(evaluateVision(input.cases), null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}
