import type { ImagemAnaliseResponse, StatusAnaliseImagem } from "./types";
import { formatarElementosVisiveis, TEXTOS_FOTO, textoSemAchados } from "./conversa-textos";

/**
 * Resposta controlada pela aplicação: o texto livre do modelo não define
 * certeza nem próximo passo. Evidência insuficiente tem precedência.
 * Usa dados estruturados (elementosVisiveis, achados com localização) para
 * compor feedbacks factuais e humanizados.
 */
export function respostaDaFoto(
  status: StatusAnaliseImagem,
  analise: ImagemAnaliseResponse | undefined,
  indiceFoto = 0
): string {
  if (status === "PENDENTE" || status === "PROCESSANDO") return TEXTOS_FOTO.analisando;
  if (status === "FALHOU") return TEXTOS_FOTO.falha;
  if (analise?.qualidade === "INSUFICIENTE") return TEXTOS_FOTO.insuficiente;
  if (!analise || analise.qualidade !== "SUFICIENTE") return TEXTOS_FOTO.neutra;

  const confirmaveis = analise.achados.filter((a) => a.confianca === "MEDIA" || a.confianca === "ALTA");
  const incertos = analise.achados.length - confirmaveis.length;

  if (confirmaveis.length > 0) {
    const primeiro = confirmaveis[0];
    const tipo = primeiro.tipo?.trim();
    const loc = primeiro.localizacao?.trim();
    const detalhePonto = loc && tipo ? `no(a) ${loc} (${tipo})` : loc ? `no(a) ${loc}` : tipo ? `(${tipo})` : "";

    if (confirmaveis.length === 1) {
      const partePonto = detalhePonto ? ` ${detalhePonto}` : "";
      return `Notei 1 ponto de atenção${partePonto} nesta foto. Já deixei marcado para conferirmos na etapa de conferência!`
        + (incertos > 0 ? " Outros sinais ainda precisam de uma foto mais próxima para confirmação." : "");
    }
    return `Notei ${confirmaveis.length} pontos de atenção nesta foto. Já deixei tudo marcado para conferirmos na etapa de conferência!`
      + (incertos > 0 ? " Outros sinais ainda precisam de uma foto mais próxima para confirmação." : "");
  }

  if (incertos > 0) return TEXTOS_FOTO.incerta;

  const elementosFormatados = formatarElementosVisiveis(analise.elementosVisiveis);
  return textoSemAchados(indiceFoto, elementosFormatados);
}
