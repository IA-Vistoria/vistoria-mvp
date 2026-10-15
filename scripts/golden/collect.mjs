/**
 * Coletor do conjunto de referência: para cada foto rotulada por uma pessoa, cria uma vistoria descartável, envia a foto
 * pela API real do aplicativo, espera a análise e guarda o que a IA apontou. Nada de provedor é chamado diretamente:
 * mede o produto inteiro (prompt, validação, consolidação). Chamar um provedor REAL custa dinheiro e envia fotos a
 * terceiros — só com autorização explícita (ver README).
 */

export const CATEGORIAS = new Set([
  "FISSURA", "TRINCA", "UMIDADE_INFILTRACAO", "MOFO", "EFLORESCENCIA", "CORROSAO", "PINTURA", "REVESTIMENTO", "REJUNTE", "PISO",
  "FORRO_TETO", "ESQUADRIA", "VIDRO", "PORTA", "LOUCA_METAL", "ELETRICA", "HIDRAULICA", "RALO_CAIMENTO", "LIMPEZA_OBRA", "OUTRO",
]);

/** A API usa {x,y,largura,altura}; o avaliador (evaluate-vision) usa {x,y,width,height}. */
const paraCaixa = ({ x, y, largura, altura }) => ({ x, y, width: largura, height: altura });

/** O servidor valida o conteúdo: o tipo declarado precisa bater com os bytes (uma foto PNG chamada .jpg continua PNG). */
export function detectarMime(bytes) {
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "image/jpeg";
  return "application/octet-stream";
}

const espera = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function validar(rotulos) {
  const ids = new Set();
  for (const r of rotulos) {
    if (!r.id || ids.has(r.id)) throw new Error(`id repetido ou ausente: ${r.id}`);
    ids.add(r.id);
    if (!Array.isArray(r.expected)) throw new Error(`rótulo ${r.id} sem lista "expected" (use [] para foto limpa)`);
    for (const e of r.expected) {
      if (!CATEGORIAS.has(e.category)) throw new Error(`categoria inválida em ${r.id}: ${e.category}`);
    }
  }
}

export async function coletar({
  base, token, rotulos, lerArquivo, fetchFn = fetch, esperar = espera, agora = () => Date.now(),
  tentativas = 60, intervaloMs = 1000, incluirConfiancaBaixa = false,
}) {
  validar(rotulos);
  const cabecalho = { Authorization: `Bearer ${token}` };
  const casos = [];
  const falhas = [];

  for (const rotulo of rotulos) {
    try {
      const criada = await fetchFn(`${base}/vistorias`, {
        method: "POST", headers: { ...cabecalho, "Content-Type": "application/json" },
        body: JSON.stringify({ endereco: `Conjunto de referência · ${rotulo.id}`, tipoImovel: "APARTAMENTO", ambientes: [{ tipo: rotulo.tipoAmbiente ?? "SALA", nome: "Ambiente" }] }),
      });
      if (!criada.ok) throw new Error(`criar vistoria (${criada.status})`);
      const vistoria = await criada.json();

      const consulta = new URLSearchParams({ ambienteId: String(vistoria.ambientes[0].id), categoria: rotulo.categoria ?? "VISAO_GERAL" });
      if (rotulo.elementoAlvo) consulta.set("elementoAlvo", rotulo.elementoAlvo);
      const formulario = new FormData();
      const bytes = await lerArquivo(rotulo.arquivo);
      formulario.append("file", new Blob([bytes], { type: detectarMime(bytes) }), rotulo.arquivo);
      const inicio = agora();
      const enviada = await fetchFn(`${base}/vistorias/${vistoria.id}/imagens?${consulta}`, { method: "POST", headers: cabecalho, body: formulario });
      if (!enviada.ok) throw new Error(`upload (${enviada.status})`);
      const resposta = await enviada.json();
      const imagemId = resposta.imagens?.at(-1)?.id ?? resposta.id;

      let analise = null;
      for (let i = 0; i < tentativas; i++) {
        const r = await fetchFn(`${base}/vistorias/${vistoria.id}/imagens/${imagemId}/analise`, { headers: cabecalho });
        if (r.ok) {
          const dados = await r.json();
          if (dados.statusAnalise === "CONCLUIDA" || dados.statusAnalise === "FALHOU") { analise = dados; break; }
        }
        await esperar(intervaloMs);
      }
      if (!analise) throw new Error("tempo esgotado esperando a análise");
      if (analise.statusAnalise === "FALHOU") throw new Error("análise FALHOU");

      const insuficiente = analise.qualidade === "INSUFICIENTE";
      const achados = insuficiente ? [] : (analise.achados ?? []).filter((a) => incluirConfiancaBaixa || a.confianca !== "BAIXA");
      casos.push({
        id: rotulo.id,
        expected: rotulo.expected.map(({ category, box }) => (box ? { category, box } : { category })),
        predicted: achados.map((a) => ({ category: a.categoriaCodigo ?? "OUTRO", ...(a.areaMarcada ? { box: paraCaixa(a.areaMarcada) } : {}) })),
        latencyMs: agora() - inicio,
        ...(insuficiente ? { abstencao: true } : {}),
      });
    } catch (erro) {
      falhas.push({ id: rotulo.id, motivo: erro.message });
    }
  }
  return { casos, falhas };
}
