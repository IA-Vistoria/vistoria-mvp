import type { ImagemAnaliseResponse, StatusAnaliseImagem } from "./types";
import { formatarElementosVisiveis, TEXTOS_FOTO, textoSemAchados } from "./conversa-textos";
import { rotuloElemento } from "./room-checklist";

/** Contexto do roteiro de captura calculado pela aplicação (nunca texto do provider). */
export interface ContextoRoteiroFoto {
  /** Item que a foto de detalhe pretendia registrar. */
  alvo?: string | null;
  /** Próximo item pendente do checklist após esta foto, se houver. */
  proximo?: string | null;
}

/**
 * Resposta controlada pela aplicação: o texto livre do modelo não define
 * certeza nem próximo passo. Evidência insuficiente tem precedência.
 * Usa dados estruturados (elementosVisiveis, achados com localização) para
 * compor feedbacks factuais e humanizados. Quando a foto tinha alvo do
 * checklist, a resposta marca o item e indica o próximo passo do roteiro.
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
      : TEXTOS_FOTO.insuficiente;
  }
  if (!analise || analise.qualidade !== "SUFICIENTE") return TEXTOS_FOTO.neutra;

  const marcacao = contexto.alvo
    ? `Marquei ${rotuloElemento(contexto.alvo)} no checklist. ${contexto.proximo
        ? `Próximo: ${rotuloElemento(contexto.proximo)}.`
        : "O checklist está coberto; você pode concluir o ambiente."}`
    : null;

  const confirmaveis = analise.achados.filter((a) => a.confianca === "MEDIA" || a.confianca === "ALTA");
  const incertos = analise.achados.length - confirmaveis.length;

  if (confirmaveis.length > 0) {
    const primeiro = confirmaveis[0];
    const tipo = primeiro.tipo?.trim();
    const loc = primeiro.localizacao?.trim();
    const detalhePonto = loc && tipo ? `no(a) ${loc} (${tipo})` : loc ? `no(a) ${loc}` : tipo ? `(${tipo})` : "";

    const relato = confirmaveis.length === 1
      ? `Notei 1 ponto de atenção${detalhePonto ? ` ${detalhePonto}` : ""} nesta foto. Já deixei marcado para conferirmos na etapa de conferência!`
      : `Notei ${confirmaveis.length} pontos de atenção nesta foto. Já deixei tudo marcado para conferirmos na etapa de conferência!`;
    return relato
      + (incertos > 0 ? " Outros sinais ainda precisam de uma foto mais próxima para confirmação." : "")
      + (marcacao ? ` ${marcacao}` : "");
  }

  if (incertos > 0) return marcacao ? `${TEXTOS_FOTO.incerta} ${marcacao}` : TEXTOS_FOTO.incerta;

  if (marcacao) return marcacao;

  const elementosFormatados = formatarElementosVisiveis(analise.elementosVisiveis);
  return textoSemAchados(indiceFoto, elementosFormatados);
}
