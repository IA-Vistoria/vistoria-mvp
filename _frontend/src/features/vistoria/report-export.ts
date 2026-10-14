import { formatarDataVistoria } from "@/lib/date-time";

import { listarApontamentos } from "./apontamentos";
import { classificarDecisao, type LeituraDecisao } from "./verification-options";
import type { Apontamento, VistoriaResponse } from "./types";

/** Uma operação de exportação por vez evita requisições duplicadas do PDF. */
export type OperacaoExportacao = "idle" | "download" | "share";

export type ResultadoCopia = "copiado" | "indisponivel" | "negado";

export function leituraDoApontamento(vistoria: VistoriaResponse, apontamento: Apontamento): LeituraDecisao {
  const { imagemId, indiceAchado } = apontamento.representante;
  const manifestacao = vistoria.manifestacoes.find((m) => m.imagemId === imagemId && m.indiceAchado === indiceAchado);
  return classificarDecisao(manifestacao?.decisao ?? apontamento.decisao, manifestacao?.contexto);
}

/** Pedidos de correção: confirmados e com contexto; contestados e não avaliados ficam fora. */
export function contarPedidosDeCorrecao(vistoria: VistoriaResponse): number {
  return listarApontamentos(vistoria).filter((apontamento) => {
    const leitura = leituraDoApontamento(vistoria, apontamento);
    return leitura === "CONFIRMADO" || leitura === "CONTEXTO";
  }).length;
}

function contar(vistoria: VistoriaResponse, leitura: LeituraDecisao): number {
  return listarApontamentos(vistoria).filter((apontamento) => leituraDoApontamento(vistoria, apontamento) === leitura).length;
}

/**
 * Mensagem sugerida, editável pela pessoa antes de usar. Não presume
 * destinatário nem aconselha sobre o termo de recebimento; explica o que
 * ficou fora do pedido.
 */
export function montarMensagemEnvio(vistoria: VistoriaResponse): string {
  const datas = datasRelatorio(vistoria);
  const data = datas.vistoria
    ? `, vistoria realizada em ${datas.vistoria}`
    : datas.formalizacao ? `, relatório formalizado em ${datas.formalizacao}` : "";
  const pedidos = contarPedidosDeCorrecao(vistoria);
  const contestados = contar(vistoria, "CONTESTADO");
  const naoAvaliados = contar(vistoria, "NAO_AVALIADO");
  let texto = `Olá! Segue em anexo o relatório da vistoria do imóvel ${vistoria.endereco}${data}.`;
  if (pedidos === 0) {
    texto += " Encaminho o relatório para registro e conhecimento.";
  } else if (pedidos === 1) {
    texto += " Peço a verificação e a correção do ponto listado em \"O que pedir à construtora\" no relatório.";
  } else {
    texto += ` Peço a verificação e a correção dos ${pedidos} pontos listados em "O que pedir à construtora" no relatório.`;
  }
  if (contestados > 0) {
    texto += contestados === 1
      ? " 1 apontamento contestado por mim ficou fora do pedido."
      : ` ${contestados} apontamentos contestados por mim ficaram fora do pedido.`;
  }
  if (naoAvaliados > 0) {
    texto += naoAvaliados === 1
      ? " 1 apontamento que ainda não avaliei ficou fora do pedido."
      : ` ${naoAvaliados} apontamentos que ainda não avaliei ficaram fora do pedido.`;
  }
  if (vistoria.relatorioCodigoVerificacao) {
    texto += ` Código de verificação: ${vistoria.relatorioCodigoVerificacao}.`;
  }
  return texto;
}

/**
 * Datas com significados distintos: `dataVistoria` é o agendamento/realização
 * da visita; `dataConclusao` de um relatório formalizado é a formalização.
 * Criação e conclusão nunca viram a data da vistoria.
 */
export function datasRelatorio(vistoria: Pick<VistoriaResponse, "status" | "dataVistoria" | "dataConclusao">): {
  vistoria: string | null;
  formalizacao: string | null;
} {
  return {
    vistoria: vistoria.dataVistoria ? formatarDataVistoria(vistoria.dataVistoria) : null,
    formalizacao: vistoria.status === "RELATORIO_DISPONIVEL" && vistoria.dataConclusao
      ? formatarDataVistoria(vistoria.dataConclusao)
      : null,
  };
}

/** Copia e informa o resultado real; ausência ou recusa da API não vira "copiado". */
export async function copiarTexto(texto: string): Promise<ResultadoCopia> {
  if (typeof navigator === "undefined" || typeof navigator.clipboard?.writeText !== "function") return "indisponivel";
  try {
    await navigator.clipboard.writeText(texto);
    return "copiado";
  } catch {
    return "negado";
  }
}

/**
 * Dispara o download sem revogar a URL no mesmo tique (o Safari do iOS
 * cancela o download) e registra a URL para limpeza ao desmontar.
 */
export function baixarArquivo(
  blob: Blob,
  nome: string,
  urls: Set<string>,
  agendar: (limpar: () => void, ms: number) => unknown = setTimeout,
) {
  const url = URL.createObjectURL(blob);
  urls.add(url);
  const link = document.createElement("a");
  link.href = url;
  link.download = nome;
  link.click();
  agendar(() => {
    if (urls.has(url)) {
      URL.revokeObjectURL?.(url);
      urls.delete(url);
    }
  }, 60_000);
}
