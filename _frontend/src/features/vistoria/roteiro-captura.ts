import { TEXTOS_FOTO } from "./conversa-textos";
import { rotuloElemento } from "./room-checklist";
import type { ImagemAnaliseResponse, ImagemVistoria } from "./types";

export const META_VISAO_GERAL = 4;

export type EstadoElemento = "coberto" | "dispensado" | "em_analise" | "pendente";
export type EtapaCaptura = "VISAO_GERAL" | "DETALHE";

export interface ItemRoteiro {
  codigo: string;
  rotulo: string;
  estado: EstadoElemento;
  fotoId: number | null;
}

export type AnalisesPorImagem = Record<number, ImagemAnaliseResponse | undefined>;

export const DICAS_ENQUADRAMENTO: Record<string, string> = {
  BOX_VEDACAO: "Mostre o box inteiro e aproxime a lente das vedações.",
  RALO_CAIMENTO: "Inclua o ralo e uma área do piso ao redor.",
  REJUNTE_REVESTIMENTO: "Aproxime a foto do rejunte e do revestimento.",
  LOUCAS_METAIS: "Mostre as louças e os metais com boa iluminação.",
  BANCADA_CUBA: "Enquadre a bancada, a cuba e as bordas visíveis.",
  TETO_FORRO: "Afaste-se o suficiente para mostrar o teto por completo.",
  PORTA: "Mostre a porta inteira, incluindo batente e fechadura.",
  PONTOS_AGUA_GAS: "Aproxime os pontos de água ou gás sem cortar a imagem.",
  TOMADAS_INTERRUPTORES: "Enquadre a tomada ou o interruptor de frente.",
  PISO_RODAPE: "Inclua o piso e o rodapé no mesmo enquadramento.",
  JANELA_ESQUADRIA: "Mostre a janela inteira e as esquadrias de perto.",
  TANQUE: "Mostre o tanque, a torneira e a área ao redor.",
  PAREDES: "Fotografe a parede de frente, com luz uniforme.",
  GUARDA_CORPO: "Mostre o guarda-corpo por inteiro e seus pontos de fixação.",
  QUADRO_ELETRICO: "Enquadre o quadro elétrico de frente, sem reflexos.",
  INTERFONE: "Aproxime o interfone de frente e mantenha-o nítido.",
  PORTAO: "Mostre o portão inteiro e os pontos de abertura.",
};

function normalizarCodigo(valor: string | null | undefined): string | null {
  const codigo = valor?.trim().toUpperCase();
  return codigo || null;
}

function codigosUnicos(codigos: readonly string[] | undefined): string[] {
  const encontrados = new Set<string>();
  return (codigos ?? []).flatMap((codigo) => {
    const normalizado = normalizarCodigo(codigo);
    if (!normalizado || encontrados.has(normalizado)) return [];
    encontrados.add(normalizado);
    return [normalizado];
  });
}

function analiseFoiSuficiente(analise: ImagemAnaliseResponse | undefined): boolean {
  return (
    analise?.statusAnalise === "CONCLUIDA" &&
    analise.qualidade === "SUFICIENTE"
  );
}

function alvoEmAnalise(foto: ImagemVistoria, analise: ImagemAnaliseResponse | undefined): string | null {
  if (foto.categoria !== "DETALHE") return null;
  const status = analise?.statusAnalise ?? foto.statusAnalise;
  if (status !== "PENDENTE" && status !== "PROCESSANDO") return null;
  return normalizarCodigo(foto.elementoAlvo);
}

/**
 * Captura ponto a ponto: uma foto avança um item. Visão geral dá contexto e
 * achados, mas não cobre nada. Foto de detalhe cobre só o alvo pedido, desde
 * que a IA o tenha visto; a 2ª foto suficiente do mesmo alvo o cobre mesmo
 * assim, para o cliente não ficar preso a uma falha de leitura da IA.
 */
export function coberturaNovaPorFoto(
  fotos: readonly ImagemVistoria[],
  analises: AnalisesPorImagem,
): Record<number, string[]> {
  const suficientesPorAlvo = new Map<string, number>();
  return [...fotos].sort((a, b) => a.id - b.id).reduce<Record<number, string[]>>((cobertura, foto) => {
    if (foto.categoria !== "DETALHE") return cobertura;
    const alvo = normalizarCodigo(foto.elementoAlvo);
    const analise = analises[foto.id];
    if (!alvo || !analiseFoiSuficiente(analise)) return cobertura;

    const tentativas = (suficientesPorAlvo.get(alvo) ?? 0) + 1;
    suficientesPorAlvo.set(alvo, tentativas);
    const visto = codigosUnicos(analise?.elementosVisiveis).includes(alvo);
    if (visto || tentativas >= 2) cobertura[foto.id] = [alvo];
    return cobertura;
  }, {});
}

export function calcularRoteiro(
  elementosSugeridos: readonly string[] | undefined,
  elementosDispensados: readonly string[] | undefined,
  fotos: readonly ImagemVistoria[],
  analises: AnalisesPorImagem,
): ItemRoteiro[] {
  const fotoPorElemento = new Map<string, number>();
  for (const [fotoId, elementos] of Object.entries(coberturaNovaPorFoto(fotos, analises))) {
    for (const elemento of elementos) {
      const fotoAtual = fotoPorElemento.get(elemento);
      const proximaFoto = Number(fotoId);
      if (fotoAtual === undefined || proximaFoto > fotoAtual) fotoPorElemento.set(elemento, proximaFoto);
    }
  }

  const aguardandoAnalise = new Set(
    fotos
      .map((foto) => alvoEmAnalise(foto, analises[foto.id]))
      .filter((alvo): alvo is string => alvo !== null),
  );
  const dispensados = new Set(codigosUnicos(elementosDispensados));

  return codigosUnicos(elementosSugeridos).map((codigo) => {
    const fotoId = fotoPorElemento.get(codigo) ?? null;
    const estado: EstadoElemento = fotoId
      ? "coberto"
      : dispensados.has(codigo)
        ? "dispensado"
        : aguardandoAnalise.has(codigo)
          ? "em_analise"
          : "pendente";

    return { codigo, rotulo: rotuloElemento(codigo), estado, fotoId };
  });
}

export function proximoAlvo(itens: readonly ItemRoteiro[], selecao?: string | null): string | null {
  const selecionado = normalizarCodigo(selecao);
  if (selecionado && itens.some((item) => item.codigo === selecionado && item.estado === "pendente")) {
    return selecionado;
  }
  return itens.find((item) => item.estado === "pendente")?.codigo ?? null;
}

export function roteiroCompleto(itens: readonly ItemRoteiro[]): boolean {
  return itens.every((item) => item.estado === "coberto" || item.estado === "dispensado");
}

export interface EtapaAtualArgs {
  fotosVisaoGeral: number;
  fotosDetalhe: number;
  refazerVisaoGeral: boolean;
  pulouParaDetalhes: boolean;
}

export function etapaAtual({ fotosVisaoGeral, fotosDetalhe, refazerVisaoGeral, pulouParaDetalhes }: EtapaAtualArgs): EtapaCaptura {
  if (refazerVisaoGeral) return "VISAO_GERAL";
  if (fotosDetalhe > 0 || pulouParaDetalhes || fotosVisaoGeral >= META_VISAO_GERAL) return "DETALHE";
  return "VISAO_GERAL";
}

export function dicaEnquadramento(codigo: string): string {
  return DICAS_ENQUADRAMENTO[normalizarCodigo(codigo) ?? ""] ?? "Mostre o item em detalhe, com boa iluminação e sem reflexos.";
}

export interface ContextoCaptura {
  etapa: EtapaCaptura;
  fotosVisaoGeral: number;
  alvo: string | null;
  refazerVisaoGeral: boolean;
  temAchadoGuia: boolean;
  aguardandoFoto?: boolean;
}

export interface InstrucaoGuiaArgs extends ContextoCaptura {
  itens: readonly ItemRoteiro[];
  /** Orientação para ambiente sem elementosSugeridos; definida pela tela com o checklist do tipo. */
  detalheGenerico?: string;
}

export function instrucaoGuia({
  etapa,
  fotosVisaoGeral,
  alvo,
  itens,
  refazerVisaoGeral,
  temAchadoGuia,
  detalheGenerico,
  aguardandoFoto,
}: InstrucaoGuiaArgs): string {
  if (aguardandoFoto) {
    return "Estou analisando esta foto. Aguarde o resultado para saber se precisa repetir; se quiser, pode continuar fotografando.";
  }
  if (refazerVisaoGeral) {
    return TEXTOS_FOTO.novaVisaoGeral;
  }
  if (etapa === "VISAO_GERAL") {
    const numero = Math.min(fotosVisaoGeral + 1, META_VISAO_GERAL);
    return `Registre a visão geral do ambiente (${numero} de ${META_VISAO_GERAL}), mostrando o espaço inteiro.`;
  }
  if (alvo) {
    return `Agora fotografe ${rotuloElemento(alvo)}. ${dicaEnquadramento(alvo)}`;
  }
  if (itens.some((item) => item.estado === "em_analise")) {
    return "Ainda há itens em análise. Aguarde o resultado das fotos enviadas antes de concluir o checklist.";
  }
  if (temAchadoGuia) {
    return TEXTOS_FOTO.detalheAchado;
  }
  if (itens.length === 0) {
    return detalheGenerico ?? "Tire fotos de detalhe do ambiente, com boa iluminação.";
  }
  if (roteiroCompleto(itens)) {
    return "Checklist coberto. Você pode concluir o ambiente ou registrar mais fotos.";
  }
  return "Escolha um item pendente do checklist para fotografar.";
}

export function rotuloBotaoCaptura({
  etapa,
  fotosVisaoGeral,
  alvo,
  refazerVisaoGeral,
  temAchadoGuia,
  aguardandoFoto,
}: ContextoCaptura): string {
  if (aguardandoFoto) return "Continuar fotografando";
  if (refazerVisaoGeral) return "Refazer visão geral";
  if (etapa === "VISAO_GERAL") {
    const numero = Math.min(fotosVisaoGeral + 1, META_VISAO_GERAL);
    return `Tirar visão geral (${numero} de ${META_VISAO_GERAL})`;
  }
  if (alvo) return `Fotografar ${rotuloElemento(alvo)}`;
  if (temAchadoGuia) return "Fotografar ponto indicado";
  return "Tirar fotos de detalhe";
}
