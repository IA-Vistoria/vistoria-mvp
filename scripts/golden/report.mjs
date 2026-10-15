/**
 * Medidas do conjunto de referência ("golden set") da IA de vistoria. Puro e sem rede: recebe casos já coletados
 * ({ id, expected: [{category}], predicted: [{category}] }) e devolve números. Quem coleta fica em `collect.mjs`.
 *
 * Duas medidas importam mais que a precisão média para este produto:
 *  - falsa confirmação em fotos limpas: o app apontar defeito onde não há (quebra a confiança do usuário);
 *  - recall das categorias que mais pesam (umidade, fissura): deixar de apontar o que existe.
 */

const razao = (num, den) => (den === 0 ? null : num / den);

export function relatorioPorCategoria(casos) {
  const por = {};
  const ref = (categoria) => (por[categoria] ??= { truePositive: 0, falsePositive: 0, falseNegative: 0, expected: 0 });
  for (const caso of casos) {
    const esperado = new Map();
    for (const e of caso.expected) esperado.set(e.category, (esperado.get(e.category) ?? 0) + 1);
    const previsto = new Map();
    for (const p of caso.predicted) previsto.set(p.category, (previsto.get(p.category) ?? 0) + 1);
    for (const categoria of new Set([...esperado.keys(), ...previsto.keys()])) {
      const e = esperado.get(categoria) ?? 0;
      const p = previsto.get(categoria) ?? 0;
      const acertos = Math.min(e, p);
      const r = ref(categoria);
      r.truePositive += acertos;
      r.falsePositive += p - acertos;
      r.falseNegative += e - acertos;
      r.expected += e;
    }
  }
  return Object.fromEntries(Object.entries(por).map(([categoria, r]) => [categoria, {
    ...r,
    precision: razao(r.truePositive, r.truePositive + r.falsePositive),
    recall: razao(r.truePositive, r.truePositive + r.falseNegative),
  }]));
}

export function taxaDeFalsaConfirmacao(casos) {
  const limpas = casos.filter((c) => c.expected.length === 0);
  const comApontamento = limpas.filter((c) => c.predicted.length > 0).length;
  return { fotosLimpas: limpas.length, comApontamento, taxa: razao(comApontamento, limpas.length) };
}

/**
 * Compara com o baseline versionado. Reprova se a falsa confirmação subir mais de `limiteFalsaConfirmacao`
 * (2 p.p.) ou se o recall de categoria vigiada cair mais de `limiteRecall` (5 p.p.) com suporte mínimo.
 * Amostra pequena não reprova: vira aviso (não se decide com 2 fotos).
 */
export function compararComBaseline(baseline, atual, {
  limiteFalsaConfirmacao = 0.02, limiteRecall = 0.05, categoriasVigiadas = ["UMIDADE_INFILTRACAO", "MOFO", "FISSURA", "TRINCA"], suporteMinimo = 5,
} = {}) {
  const violacoes = [];
  const avisos = [];
  if (!baseline) return { ok: true, violacoes, avisos: ["Sem baseline: execute com --fixar-baseline para gravar a referência atual."] };

  const antes = baseline.falsaConfirmacao?.taxa;
  const depois = atual.falsaConfirmacao?.taxa;
  if (antes != null && depois != null && depois - antes > limiteFalsaConfirmacao + 1e-9) {
    violacoes.push(`Falsa confirmação em fotos limpas subiu de ${(antes * 100).toFixed(1)}% para ${(depois * 100).toFixed(1)}% (limite +${limiteFalsaConfirmacao * 100} p.p.).`);
  } else if (antes == null || depois == null) {
    avisos.push("Falsa confirmação sem dados suficientes (falta foto limpa no baseline ou no atual).");
  }

  for (const categoria of categoriasVigiadas) {
    const a = baseline.porCategoria?.[categoria];
    const b = atual.porCategoria?.[categoria];
    if (!a || !b || a.recall == null || b.recall == null) continue;
    const queda = a.recall - b.recall;
    if (queda <= limiteRecall + 1e-9) continue;
    if (Math.min(a.expected, b.expected) < suporteMinimo) {
      avisos.push(`Recall de ${categoria} caiu ${(queda * 100).toFixed(1)} p.p., mas o suporte é menor que ${suporteMinimo} fotos: sem decisão.`);
    } else {
      violacoes.push(`Recall de ${categoria} caiu de ${(a.recall * 100).toFixed(1)}% para ${(b.recall * 100).toFixed(1)}% (limite -${limiteRecall * 100} p.p.).`);
    }
  }
  return { ok: violacoes.length === 0, violacoes, avisos };
}

const pct = (valor) => (valor == null ? "—" : `${(valor * 100).toFixed(1)}%`);

export function paraMarkdown(relatorio) {
  const linhas = [`# Relatório do conjunto de referência`, "", `Provedor: **${relatorio.provider ?? "desconhecido"}** · fotos: ${relatorio.fotos} · abstenções (foto insuficiente): ${relatorio.abstencoes ?? 0}`, ""];
  const f = relatorio.falsaConfirmacao;
  linhas.push("## Falsa confirmação em fotos limpas", "");
  linhas.push(f.taxa == null ? "Sem fotos limpas no conjunto: a taxa não pode ser calculada." : `${f.comApontamento} de ${f.fotosLimpas} fotos limpas receberam algum apontamento (**${pct(f.taxa)}**).`, "");
  linhas.push("## Por categoria", "", "| Categoria | Esperados | Precisão | Recall |", "|---|---|---|---|");
  for (const [categoria, r] of Object.entries(relatorio.porCategoria).sort()) linhas.push(`| ${categoria} | ${r.expected} | ${pct(r.precision)} | ${pct(r.recall)} |`);
  if (Object.keys(relatorio.porCategoria).length === 0) linhas.push("| — | 0 | — | — |");
  linhas.push("", "> Esta avaliação não mede qualidade real sem fotos e rótulos humanos representativos; com o provedor mock ela só valida o harness.");
  return linhas.join("\n") + "\n";
}

export function montarRelatorio(casos, meta = {}) {
  return {
    ...meta,
    fotos: casos.length,
    abstencoes: casos.filter((c) => c.abstencao).length,
    falsaConfirmacao: taxaDeFalsaConfirmacao(casos),
    porCategoria: relatorioPorCategoria(casos),
  };
}
