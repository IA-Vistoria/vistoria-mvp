import type {
  Apontamento,
  ConfiancaAchado,
  GravidadeAchado,
  VistoriaResponse,
} from "./types";

/**
 * Retorna os apontamentos consolidados da vistoria.
 * Se a resposta não contiver a lista `apontamentos` (ex.: respostas legadas ou fixtures simuladas antigas),
 * gera uma lista sintética de apontamentos (um por achado), ignorando os achados com categoria "LIMPEZA_OBRA".
 */
export function listarApontamentos(vistoria: VistoriaResponse | null | undefined): Apontamento[] {
  if (!vistoria) {
    return [];
  }

  if (Array.isArray(vistoria.apontamentos)) {
    return vistoria.apontamentos;
  }

  // Fallback para vistorias/fixtures sem o campo `apontamentos` consolidado
  const analise = vistoria.analiseIa;
  if (!analise || !Array.isArray(analise.imagens)) {
    return [];
  }

  const manifestacoes = vistoria.manifestacoes ?? [];
  const lista: Apontamento[] = [];

  for (const imagem of analise.imagens) {
    if (!Array.isArray(imagem.achados)) {
      continue;
    }

    for (const achado of imagem.achados) {
      if (achado.categoriaCodigo === "LIMPEZA_OBRA") {
        continue;
      }

      const imagemId = imagem.imagemId;
      const indice = achado.indice;
      const review = manifestacoes.find(
        (m) => m.imagemId === imagemId && m.indiceAchado === indice
      );

      const gravidade: GravidadeAchado =
        achado.gravidadeNormalizada ??
        ((achado.gravidade as GravidadeAchado) || "BAIXA");
      const confianca: ConfiancaAchado =
        achado.confiancaNormalizada ??
        ((achado.confianca as ConfiancaAchado) || "BAIXA");

      lista.push({
        id: `a-${imagemId}-${indice}`,
        ambienteId: imagem.ambiente?.id ?? null,
        ambienteNome: imagem.ambiente?.nome ?? "Ambiente",
        elemento: achado.area || "OUTRO",
        defeito: achado.tipo || "OUTRO",
        titulo: `${achado.area || "Item"} · ${achado.tipo || "apontamento"}`,
        gravidade,
        confianca,
        representante: { imagemId, indiceAchado: indice },
        membros: [{ imagemId, indiceAchado: indice }],
        fotos: [imagemId],
        respondido: Boolean(review),
        decisao: review?.decisao ?? null,
      });
    }
  }

  const ordemAmbiente = new Map(
    (vistoria.ambientes ?? []).map((amb) => [amb.id, amb.ordem])
  );
  const pesoGravidade: Record<GravidadeAchado, number> = {
    CRITICA: 3,
    ALTA: 3,
    MEDIA: 2,
    BAIXA: 1,
  };

  lista.sort((a, b) => {
    const ordA =
      a.ambienteId != null
        ? (ordemAmbiente.get(a.ambienteId) ?? Number.MAX_SAFE_INTEGER)
        : Number.MAX_SAFE_INTEGER;
    const ordB =
      b.ambienteId != null
        ? (ordemAmbiente.get(b.ambienteId) ?? Number.MAX_SAFE_INTEGER)
        : Number.MAX_SAFE_INTEGER;
    if (ordA !== ordB) {
      return ordA - ordB;
    }

    const pesoA = pesoGravidade[a.gravidade] ?? 0;
    const pesoB = pesoGravidade[b.gravidade] ?? 0;
    if (pesoA !== pesoB) {
      return pesoB - pesoA;
    }

    if (a.representante.imagemId !== b.representante.imagemId) {
      return a.representante.imagemId - b.representante.imagemId;
    }
    return a.representante.indiceAchado - b.representante.indiceAchado;
  });

  return lista;
}

/**
 * Retorna o resumo da verificação ({ total, respondidos }) baseado nos apontamentos consolidados.
 */
export function resumoVerificacao(vistoria: VistoriaResponse | null | undefined): {
  total: number;
  respondidos: number;
} {
  const lista = listarApontamentos(vistoria);
  const total = lista.length;
  const respondidos = lista.filter((a) => a.respondido).length;
  return { total, respondidos };
}

const ROTULOS_ELEMENTO: Record<string, string> = {
  PISO_RODAPE: "piso e rodapé",
  PORTA: "porta",
  PAREDE_TETO: "parede e teto",
  ESQUADRIA_JANELA: "janela e esquadria",
  BANCADA_LOUCA: "bancada e louça",
  METAIS: "metais",
  TOMADA_INTERRUPTOR: "tomada e interruptor",
  OUTRO: "outro",
};

/**
 * Formata os elementos de limpeza pendente em uma string legível em português.
 * Exemplo: ["PISO_RODAPE", "PORTA"] -> "piso e rodapé, porta".
 */
export function formatarElementosLimpeza(elementos: string[] | null | undefined): string {
  if (!elementos || elementos.length === 0) {
    return "";
  }
  return elementos
    .map((el) => ROTULOS_ELEMENTO[el] ?? el.toLowerCase())
    .join(", ");
}


const CONTEXTO_NAO_AVALIAR = "Não consigo avaliar agora no local.";

/**
 * Resposta persistida do apontamento (manifestação do representante), em texto
 * para a pessoa. Deriva do estado salvo, não do histórico da conversa.
 */
export function respostaRegistrada(vistoria: VistoriaResponse, apontamento: Apontamento): string | null {
  const { imagemId, indiceAchado } = apontamento.representante;
  const manifestacao = (vistoria.manifestacoes ?? []).find(
    (m) => m.imagemId === imagemId && m.indiceAchado === indiceAchado,
  );
  const decisao = manifestacao?.decisao ?? apontamento.decisao;
  if (!decisao) return null;
  const contexto = manifestacao?.contexto?.trim() || null;
  if (decisao === "CONTEXTO_ADICIONAL" && contexto === CONTEXTO_NAO_AVALIAR) return "Não avaliado agora";
  const rotulo =
    decisao === "CONCORDO" || decisao === "CONFIRMADO" ? "Confirmado"
      : decisao === "CONTESTO" || decisao === "REJEITADO" ? "Contestado"
        : decisao === "CORRIGIDO" ? "Corrigido"
          : "Contexto adicional";
  return contexto ? `${rotulo} — ${contexto}` : rotulo;
}
