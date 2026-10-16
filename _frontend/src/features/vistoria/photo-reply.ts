import type { ImagemAnaliseResponse, StatusAnaliseImagem } from "./types";
import { formatarElementosVisiveis, TEXTOS_FOTO, textoSemAchados } from "./conversa-textos";
import { rotuloElemento } from "./room-checklist";
import { dicaEnquadramento } from "./roteiro-captura";

/** Contexto do roteiro de captura calculado pela aplicação (nunca texto do provider). */
export interface ContextoRoteiroFoto {
  /** Item que a foto de detalhe pretendia registrar. */
  alvo?: string | null;
  /** Foto geral ou de detalhe: define se a dica é "mostre o ambiente inteiro" ou "aproxime". */
  categoria?: "VISAO_GERAL" | "DETALHE" | null;
  /** O roteiro marcou o alvo com esta foto; `false` quando a IA não o viu. Ausente = marcado. */
  alvoMarcado?: boolean;
  /** @deprecated Ignorado: o próximo passo pertence somente à instrução viva. */
  proximo?: string | null;
}

const ROTULOS_CATEGORIA: Record<string, string> = {
  FISSURA: "fissura aparente", FISSURA_APARENTE: "fissura aparente", TRINCA: "trinca aparente",
  UMIDADE_INFILTRACAO: "umidade ou infiltração aparente", UMIDADE_OU_MOFO_APARENTE: "umidade ou mofo aparente",
  MOFO: "mofo aparente", MOFO_APARENTE: "mofo aparente", EFLORESCENCIA: "manchas esbranquiçadas",
  CORROSAO: "corrosão aparente", PINTURA: "acabamento da pintura", REVESTIMENTO: "revestimento",
  REJUNTE: "rejunte", PISO: "acabamento do piso", FORRO_TETO: "forro ou teto", ESQUADRIA: "esquadria",
  VIDRO: "vidro", PORTA: "porta", LOUCA_METAL: "louças ou metais", ELETRICA: "elemento elétrico visível",
  HIDRAULICA: "elemento hidráulico visível", RALO_CAIMENTO: "ralo ou acabamento do piso", LIMPEZA_OBRA: "limpeza pendente",
};

export function rotuloCategoria(categoria?: string | null, tipo?: string | null): string | null {
  for (const valor of [categoria, tipo]) {
    const codigo = valor?.normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toUpperCase().replace(/[\s-]+/g, "_");
    if (codigo && Object.hasOwn(ROTULOS_CATEGORIA, codigo)) return ROTULOS_CATEGORIA[codigo];
  }
  return null;
}

/**
 * Resposta controlada pela aplicação: o texto livre do modelo não define
 * certeza nem próximo passo. Evidência insuficiente tem precedência.
 * Usa dados estruturados (elementosVisiveis, achados com localização) para
 * compor feedbacks factuais e humanizados. Quando a foto tinha alvo do
 * checklist, a resposta registra o item sem afirmar conclusão ou próximo passo.
 */
export function respostaDaFoto(
  status: StatusAnaliseImagem,
  analise: ImagemAnaliseResponse | undefined,
  indiceFoto = 0,
  contexto: ContextoRoteiroFoto = {}
): string {
  if (status === "PENDENTE" || status === "PROCESSANDO") return TEXTOS_FOTO.analisando;
  if (status === "FALHOU") return TEXTOS_FOTO.falha;
  if (analise?.qualidade === "INSUFICIENTE") {
    return contexto.alvo
      ? `Ainda não consegui avaliar ${rotuloElemento(contexto.alvo)}; tente outra foto mostrando o item de frente, com boa luz.`
      : contexto.categoria === "VISAO_GERAL" ? TEXTOS_FOTO.insuficienteGeral : TEXTOS_FOTO.insuficiente;
  }
  if (!analise || analise.qualidade !== "SUFICIENTE") return TEXTOS_FOTO.neutra;

  if (contexto.alvo && contexto.alvoMarcado === false) {
    const item = formatarElementosVisiveis([contexto.alvo]) ?? rotuloElemento(contexto.alvo);
    return `Não consegui ver ${item} com clareza nesta foto. ${dicaEnquadramento(contexto.alvo)} Tire outra foto desse item.`;
  }

  const marcacao = contexto.alvo
    ? `Marquei ${rotuloElemento(contexto.alvo)} no checklist. Foto registrada para este item.`
    : null;

  const confirmaveis = analise.achados.filter((a) => a.confianca === "MEDIA" || a.confianca === "ALTA");
  const incertos = analise.achados.length - confirmaveis.length;

  if (confirmaveis.length > 0) {
    const primeiro = confirmaveis[0];
    const tipo = rotuloCategoria(primeiro.categoriaCodigo, primeiro.tipo);
    const loc = primeiro.localizacao?.trim();
    const detalhePonto = `${tipo ? `(${tipo})` : ""}${loc ? ` na região indicada como “${loc}”` : ""}`.trim();

    // Variantes escolhidas pela foto (determinístico): mesma foto, mesma frase; fotos seguidas, frases diferentes.
    const variante = Math.abs(indiceFoto) % 3;
    const ponto = detalhePonto ? ` ${detalhePonto}` : "";
    const n = confirmaveis.length;
    const relato = n === 1
      ? [
        `Notei 1 ponto de atenção${ponto} nesta foto. Já ficou marcado para a verificação.`,
        `Achei 1 ponto de atenção${ponto}. Deixei anotado para a verificação, onde você confere no local.`,
        `Há 1 ponto de atenção${ponto} nesta foto. Ele segue para a verificação, onde você confirma no local.`,
      ][variante]
      : [
        `Notei ${n} pontos de atenção nesta foto. Já ficaram marcados para a verificação.`,
        `Achei ${n} pontos de atenção aqui. Deixei todos anotados para a verificação, onde você confere no local.`,
        `Há ${n} pontos de atenção nesta foto. Todos seguem para a verificação, onde você confirma no local.`,
      ][variante];
    return relato
      + (incertos > 0 ? " Outros sinais ainda precisam de uma foto mais próxima para confirmação." : "")
      + (marcacao ? ` ${marcacao}` : "");
  }

  if (incertos > 0) return marcacao ? `${TEXTOS_FOTO.incerta} ${marcacao}` : TEXTOS_FOTO.incerta;

  if (marcacao) return marcacao;

  // A visão geral dá contexto, não cobertura: não lista itens como se tivessem sido avaliados.
  const elementosFormatados = contexto.categoria === "VISAO_GERAL" ? null : formatarElementosVisiveis(analise.elementosVisiveis);
  return textoSemAchados(indiceFoto, elementosFormatados);
}
