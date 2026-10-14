import { calcularRoteiro, type AnalisesPorImagem } from "./roteiro-captura";
import type { ImagemVistoria, StatusAnaliseImagem, VistoriaResponse } from "./types";

/**
 * Situação das evidências de um cômodo. Ordem de precedência:
 * sem fotos → em análise → suficiente → falha → insuficiente → desconhecida.
 * Só SUFICIENTE indica evidência utilizável; nenhuma situação significa
 * imóvel aprovado ou achados revisados.
 */
export type SituacaoEvidencia =
  | "SEM_FOTOS"
  | "EM_ANALISE"
  | "SUFICIENTE"
  | "FALHA"
  | "INSUFICIENTE"
  | "QUALIDADE_DESCONHECIDA";

export interface ResumoEvidenciasAmbiente {
  ambienteId: number;
  nome: string;
  enviadas: number;
  geraisEnviadas: number;
  detalhesEnviados: number;
  emAnalise: number;
  falhas: number;
  suficientes: number;
  insuficientes: number;
  qualidadeDesconhecida: number;
  situacao: SituacaoEvidencia;
  /** Cobertura dirigida dos itens sugeridos, pela mesma regra do roteiro de captura. */
  itens: CoberturaItens;
}

export interface CoberturaItens {
  total: number;
  cobertos: number;
  dispensados: number;
  emAnalise: number;
  pendentes: number;
}

export interface ResumoEvidencias {
  ambientes: ResumoEvidenciasAmbiente[];
  total: number;
  comFotos: number;
  semFotos: number;
  comEvidenciaSuficiente: number;
  emAnalise: number;
}

type QualidadeFoto = "EM_ANALISE" | "FALHA" | "SUFICIENTE" | "INSUFICIENTE" | "DESCONHECIDA";

function qualidadeDaFoto(foto: ImagemVistoria, vistoria: VistoriaResponse, analises: AnalisesPorImagem): QualidadeFoto {
  const incremental = analises[foto.id];
  const status: StatusAnaliseImagem = incremental?.statusAnalise ?? foto.statusAnalise;
  if (status === "PENDENTE" || status === "PROCESSANDO") return "EM_ANALISE";
  if (status === "FALHOU") return "FALHA";
  const nivel = incremental?.qualidade
    ?? vistoria.analiseIa?.imagens.find((img) => img.imagemId === foto.id)?.qualidade?.nivel
    ?? null;
  if (nivel === "SUFICIENTE") return "SUFICIENTE";
  if (nivel === "INSUFICIENTE") return "INSUFICIENTE";
  return "DESCONHECIDA";
}

function situacaoDe(r: Omit<ResumoEvidenciasAmbiente, "situacao" | "itens">): SituacaoEvidencia {
  if (r.enviadas === 0) return "SEM_FOTOS";
  if (r.emAnalise > 0) return "EM_ANALISE";
  if (r.suficientes > 0) return "SUFICIENTE";
  if (r.falhas > 0) return "FALHA";
  if (r.insuficientes > 0) return "INSUFICIENTE";
  return "QUALIDADE_DESCONHECIDA";
}

/**
 * Resume as evidências por cômodo a partir da vistoria e, quando houver,
 * das análises incrementais por foto. Qualidade ausente vira desconhecida,
 * nunca suficiente.
 */
export function resumirEvidencias(vistoria: VistoriaResponse, analises: AnalisesPorImagem = {}): ResumoEvidencias {
  const ambientes = vistoria.ambientes.map((ambiente) => {
    const fotos = vistoria.imagens.filter((img) => img.ambienteId === ambiente.id);
    const parcial = {
      ambienteId: ambiente.id,
      nome: ambiente.nome,
      enviadas: fotos.length,
      geraisEnviadas: fotos.filter((f) => f.categoria === "VISAO_GERAL").length,
      detalhesEnviados: fotos.filter((f) => f.categoria === "DETALHE").length,
      emAnalise: 0,
      falhas: 0,
      suficientes: 0,
      insuficientes: 0,
      qualidadeDesconhecida: 0,
    };
    for (const foto of fotos) {
      const qualidade = qualidadeDaFoto(foto, vistoria, analises);
      if (qualidade === "EM_ANALISE") parcial.emAnalise += 1;
      else if (qualidade === "FALHA") parcial.falhas += 1;
      else if (qualidade === "SUFICIENTE") parcial.suficientes += 1;
      else if (qualidade === "INSUFICIENTE") parcial.insuficientes += 1;
      else parcial.qualidadeDesconhecida += 1;
    }
    const roteiro = calcularRoteiro(ambiente.elementosSugeridos, ambiente.elementosDispensados, fotos, analises);
    const itens: CoberturaItens = {
      total: roteiro.length,
      cobertos: roteiro.filter((item) => item.estado === "coberto").length,
      dispensados: roteiro.filter((item) => item.estado === "dispensado").length,
      emAnalise: roteiro.filter((item) => item.estado === "em_analise").length,
      pendentes: roteiro.filter((item) => item.estado === "pendente").length,
    };
    return { ...parcial, situacao: situacaoDe(parcial), itens };
  });

  return {
    ambientes,
    total: ambientes.length,
    comFotos: ambientes.filter((a) => a.enviadas > 0).length,
    semFotos: ambientes.filter((a) => a.enviadas === 0).length,
    comEvidenciaSuficiente: ambientes.filter((a) => a.suficientes > 0).length,
    emAnalise: ambientes.reduce((soma, a) => soma + a.emAnalise, 0),
  };
}
