#!/usr/bin/env node
/**
 * Mede a IA do aplicativo contra fotos rotuladas por pessoas.
 *
 *   node scripts/golden/run-golden.mjs --base http://127.0.0.1:3000/api --rotulos rotulos.json --fotos ./fotos \
 *        --provider mock --out ./resultado [--registrar | --email x --senha y] [--baseline baseline.json] [--fixar-baseline]
 *
 * Sai com código 1 se houver regressão contra o baseline (ver report.mjs) ou falhas de coleta.
 * ATENÇÃO: com provedor real isto envia as fotos a um terceiro e consome cota; exige autorização explícita.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { coletar } from "./collect.mjs";
import { compararComBaseline, montarRelatorio, paraMarkdown } from "./report.mjs";

export function lerArgumentos(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith("--")) continue;
    const chave = argv[i].slice(2);
    const proximo = argv[i + 1];
    if (proximo === undefined || proximo.startsWith("--")) args[chave] = true;
    else { args[chave] = proximo; i++; }
  }
  return args;
}

/** Baseline é a régua das próximas execuções: nunca fixá-la com lote vazio, falhas ou sem foto limpa. */
export function podeFixarBaseline(relatorio, falhas) {
  if (relatorio.fotos === 0) return { ok: false, motivo: "nenhuma foto medida" };
  if (falhas.length > 0) return { ok: false, motivo: `${falhas.length} falha(s) de coleta` };
  if (!relatorio.falsaConfirmacao?.fotosLimpas) return { ok: false, motivo: "o conjunto precisa ter ao menos uma foto limpa" };
  return { ok: true };
}

async function autenticar(base, args, fetchFn = fetch) {
  const cabecalho = { "Content-Type": "application/json" };
  if (args.registrar) {
    const r = await fetchFn(`${base}/auth/register`, { method: "POST", headers: cabecalho, body: JSON.stringify({ nome: "Conjunto de referência", email: `golden-${Date.now()}@vistoria.test`, senha: `Golden-${Date.now()}-x` }) });
    if (!r.ok) throw new Error(`registro (${r.status})`);
    return (await r.json()).token;
  }
  if (!args.email || !args.senha) throw new Error("informe --registrar ou --email e --senha");
  const r = await fetchFn(`${base}/auth/login`, { method: "POST", headers: cabecalho, body: JSON.stringify({ email: args.email, senha: args.senha }) });
  if (!r.ok) throw new Error(`login (${r.status})`);
  return (await r.json()).token;
}

export async function principal(argv = process.argv.slice(2)) {
  const args = lerArgumentos(argv);
  for (const obrigatorio of ["base", "rotulos", "fotos", "out"]) if (!args[obrigatorio]) throw new Error(`falta --${obrigatorio}`);
  const rotulos = JSON.parse(readFileSync(args.rotulos, "utf8"));
  const token = await autenticar(args.base, args);
  const { casos, falhas } = await coletar({
    base: args.base, token, rotulos,
    lerArquivo: async (arquivo) => readFileSync(join(args.fotos, arquivo)),
    incluirConfiancaBaixa: Boolean(args["incluir-baixa"]),
  });
  const relatorio = montarRelatorio(casos, { provider: args.provider ?? "desconhecido", geradoEm: new Date().toISOString(), falhasDeColeta: falhas.length });
  mkdirSync(args.out, { recursive: true });
  writeFileSync(join(args.out, "report.json"), JSON.stringify({ relatorio, casos, falhas }, null, 2));
  writeFileSync(join(args.out, "report.md"), paraMarkdown(relatorio));

  let baselineRecusado = false;
  if (args["fixar-baseline"]) {
    const permissao = podeFixarBaseline(relatorio, falhas);
    if (permissao.ok) {
      writeFileSync(args.baseline ?? join(args.out, "baseline.json"), JSON.stringify(relatorio, null, 2));
      process.stdout.write("Baseline gravado.\n");
    } else {
      baselineRecusado = true;
      process.stderr.write(`BASELINE NÃO GRAVADO: ${permissao.motivo}.\n`);
    }
  }
  const baseline = args.baseline && existsSync(args.baseline) && !args["fixar-baseline"] ? JSON.parse(readFileSync(args.baseline, "utf8")) : null;
  const comparacao = args["fixar-baseline"] ? { ok: true, violacoes: [], avisos: [] } : compararComBaseline(baseline, relatorio);
  for (const aviso of comparacao.avisos) process.stdout.write(`AVISO: ${aviso}\n`);
  for (const violacao of comparacao.violacoes) process.stderr.write(`REGRESSÃO: ${violacao}\n`);
  for (const falha of falhas) process.stderr.write(`FALHA DE COLETA ${falha.id}: ${falha.motivo}\n`);
  process.stdout.write(`${casos.length} fotos medidas, ${falhas.length} falhas. Relatório em ${join(args.out, "report.md")}\n`);
  return comparacao.ok && falhas.length === 0 && !baselineRecusado ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  principal().then((codigo) => { process.exitCode = codigo; }).catch((erro) => { process.stderr.write(`${erro.message}\n`); process.exitCode = 1; });
}
