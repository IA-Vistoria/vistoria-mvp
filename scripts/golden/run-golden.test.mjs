import test from "node:test";
import assert from "node:assert/strict";
import { lerArgumentos, podeFixarBaseline } from "./run-golden.mjs";

test("lê argumentos com valor e sinalizadores", () => {
  assert.deepEqual(lerArgumentos(["--base", "http://x/api", "--registrar", "--out", "saida", "--fixar-baseline"]),
    { base: "http://x/api", registrar: true, out: "saida", "fixar-baseline": true });
});

test("não fixa baseline vazio, com falhas de coleta ou sem foto limpa", () => {
  const bom = { fotos: 10, falsaConfirmacao: { fotosLimpas: 3, taxa: 0 } };
  assert.equal(podeFixarBaseline(bom, []).ok, true);
  assert.match(podeFixarBaseline({ ...bom, fotos: 0 }, []).motivo, /nenhuma foto/i);
  assert.match(podeFixarBaseline(bom, [{ id: "a", motivo: "x" }]).motivo, /falha/i);
  assert.match(podeFixarBaseline({ ...bom, falsaConfirmacao: { fotosLimpas: 0, taxa: null } }, []).motivo, /foto limpa/i);
});
