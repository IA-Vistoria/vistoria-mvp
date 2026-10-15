import { TEXTOS_COMPLEMENTO } from "./conversa-textos";
import { rotuloCategoria } from "./photo-reply";
import type {
  AnaliseVistoria,
  Apontamento,
  AreaMarcada,
  ComplementoAnaliseSnapshot,
  ComplementoFotografico,
  ImagemAnaliseResponse,
  ReferenciaAchado,
} from "./types";

/**
 * Esclarecimento de um ponto por foto complementar. Módulo puro e separado do roteiro de
 * cobertura: o roteiro continua dono da etapa, do alvo e dos quatro estados dos itens;
 * aqui só vivem a intenção temporária de captura, o estado do esclarecimento e os textos.
 */

export type RetornoComplemento = "CAPTURA" | "CHECKLIST" | "VERIFICACAO";

export type IntencaoCaptura =
  | { tipo: "ROTEIRO" }
  | { tipo: "COMPLEMENTO"; origem: ReferenciaAchado; retorno: RetornoComplemento };

export type EstadoEsclarecimento =
  | "sem_complemento"
  | "em_analise"
  | "reforcado"
  | "nao_sustentado"
  | "inconclusivo"
  | "falhou";

export interface PontoComplementavel {
  origem: ReferenciaAchado;
  titulo: string;
  localizacao: string | null;
  area: AreaMarcada | null;
}

const RETORNOS: readonly RetornoComplemento[] = ["CAPTURA", "CHECKLIST", "VERIFICACAO"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/**
 * Pontos de uma foto para os quais dá para pedir um detalhe. Exige análise suficiente e a
 * referência emitida pelo backend; cobertura do item não impede (coberto com suspeita).
 */
export function pontosComplementaveis(imagemId: number, analise: ImagemAnaliseResponse | undefined): PontoComplementavel[] {
  if (!analise || analise.statusAnalise !== "CONCLUIDA" || analise.qualidade !== "SUFICIENTE") return [];
  return analise.achados.flatMap((achado) => {
    const referencia = achado.referenciaComplemento;
    if (!referencia || referencia.imagemId !== imagemId) return [];
    const rotulo = rotuloCategoria(achado.categoriaCodigo, achado.tipo);
    return [{
      origem: referencia,
      titulo: rotulo ? capitalizar(rotulo) : "Ponto de atenção",
      localizacao: achado.localizacao?.trim() || null,
      area: achado.areaMarcada,
    }];
  });
}

function chaveDoPonto(ponto: PontoComplementavel): string {
  const normalizar = (texto: string | null) =>
    (texto ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
  return `${normalizar(ponto.titulo)}|${normalizar(ponto.localizacao)}`;
}

/**
 * Convites de detalhe por foto, sem repetir o mesmo ponto: quando várias fotos mostram o mesmo achado (mesmo título e
 * localização), só a mais recente mantém o convite; as anteriores seguem no histórico sem pedir de novo a mesma ação.
 */
export function pontosSemRepeticao(
  porFoto: ReadonlyArray<{ fotoId: number; pontos: readonly PontoComplementavel[] }>,
): Map<number, PontoComplementavel[]> {
  const ultimaFotoDoPonto = new Map<string, number>();
  for (const { fotoId, pontos } of porFoto) {
    for (const ponto of pontos) ultimaFotoDoPonto.set(chaveDoPonto(ponto), fotoId);
  }
  return new Map(porFoto.map(({ fotoId, pontos }) => [
    fotoId,
    pontos.filter((ponto) => ultimaFotoDoPonto.get(chaveDoPonto(ponto)) === fotoId),
  ]));
}

export function complementosDoPonto(
  complementos: readonly ComplementoFotografico[],
  origem: Pick<ReferenciaAchado, "imagemId" | "indiceAchado">,
): ComplementoFotografico[] {
  return complementos.filter(
    (c) => c.origem.imagemId === origem.imagemId && c.origem.indiceAchado === origem.indiceAchado,
  );
}

function maisRecente(complementos: readonly ComplementoFotografico[]): ComplementoFotografico | null {
  return complementos.reduce<ComplementoFotografico | null>(
    (atual, item) => (atual === null || item.dataCriacao >= atual.dataCriacao ? item : atual),
    null,
  );
}

export function esclarecimentoEmAndamento(complementos: readonly ComplementoFotografico[]): boolean {
  return complementos.some((c) => c.statusAnalise === "PENDENTE" || c.statusAnalise === "PROCESSANDO");
}

function detalheNaoServe(c: ComplementoFotografico): boolean {
  return c.qualidade === "INSUFICIENTE" || (c.correspondencia != null && c.correspondencia !== "MESMA_REGIAO");
}

/** Estado do ponto pelo complemento mais recente; dado inconsistente do servidor nunca vira reforço. */
export function estadoEsclarecimento(complementos: readonly ComplementoFotografico[]): EstadoEsclarecimento {
  const atual = maisRecente(complementos);
  if (!atual) return "sem_complemento";
  if (atual.statusAnalise === "PENDENTE" || atual.statusAnalise === "PROCESSANDO") return "em_analise";
  if (atual.statusAnalise === "FALHOU") return "falhou";
  if (detalheNaoServe(atual)) return "inconclusivo";
  switch (atual.resultadoComparacao) {
    case "REFORCA_INDICIO":
      return "reforcado";
    case "NAO_SUSTENTA_INDICIO":
      return "nao_sustentado";
    default:
      return "inconclusivo";
  }
}

/** Resposta controlada pela aplicação para uma comparação; texto livre do modelo não entra aqui. */
export function respostaDoComplemento(complemento: ComplementoFotografico): string {
  if (complemento.dispensadoEm) return TEXTOS_COMPLEMENTO.dispensado;
  switch (estadoEsclarecimento([complemento])) {
    case "em_analise":
      return TEXTOS_COMPLEMENTO.emAnalise;
    case "falhou":
      return TEXTOS_COMPLEMENTO.falha;
    case "reforcado":
      return TEXTOS_COMPLEMENTO.reforcado;
    case "nao_sustentado":
      return TEXTOS_COMPLEMENTO.naoSustentado;
    default:
      if (complemento.qualidade === "INSUFICIENTE") return TEXTOS_COMPLEMENTO.insuficiente;
      if (complemento.correspondencia === "OUTRA_REGIAO" || complemento.correspondencia === "INCERTA") {
        return TEXTOS_COMPLEMENTO.outraRegiao;
      }
      return TEXTOS_COMPLEMENTO.inconclusivo;
  }
}

export function iniciarComplemento(origem: ReferenciaAchado, retorno: RetornoComplemento): IntencaoCaptura {
  return { tipo: "COMPLEMENTO", origem, retorno };
}

/** Voltar ao roteiro sem tocar em fotos, etapa nem próximo alvo. */
export function cancelarComplemento(): IntencaoCaptura {
  return { tipo: "ROTEIRO" };
}

/** Parâmetros de URL gerados pela aplicação; ID e retorno vêm de valores já validados. */
export function montarParametrosComplemento(complementoId: string, retorno: RetornoComplemento): string {
  if (!UUID.test(complementoId) || !RETORNOS.includes(retorno)) {
    throw new Error("Parâmetros de retomada inválidos.");
  }
  return `complemento=${complementoId}&retorno=${retorno}`;
}

/** Lê a retomada da URL; qualquer valor fora do formato é ignorado (nunca confiar na query). */
export function lerParametrosComplemento(
  parametros: URLSearchParams,
): { complementoId: string; retorno: RetornoComplemento } | null {
  const complementoId = parametros.get("complemento");
  const retorno = parametros.get("retorno");
  if (!complementoId || !UUID.test(complementoId) || !retorno) return null;
  if (!RETORNOS.includes(retorno as RetornoComplemento)) return null;
  return { complementoId, retorno: retorno as RetornoComplemento };
}

/** Dica contextual do enquadramento; vem do tipo do ponto e do elemento, nunca de texto do provider. */
export function dicaParaPonto(ponto: PontoComplementavel): string {
  const onde = ponto.localizacao ? ` em “${ponto.localizacao}”` : "";
  return `Aproxime a câmera do ponto${onde}, centralize a marca e use boa luz, sem reflexos.`;
}

/** Um novo detalhe só faz sentido sem esclarecimento, após resultado inconclusivo ou após seguir sem ele. */
export function podeNovoDetalhe(complementos: readonly ComplementoFotografico[]): boolean {
  const estado = estadoEsclarecimento(complementos);
  if (estado === "sem_complemento" || estado === "inconclusivo") return true;
  const atual = maisRecente(complementos);
  return estado === "falhou" && Boolean(atual?.dispensadoEm);
}

/** Mesma resposta controlada, a partir do snapshot imutável do documento da análise (v3). */
export function respostaDoSnapshot(snapshot: ComplementoAnaliseSnapshot): string {
  return respostaDoComplemento({
    id: snapshot.complementoId,
    solicitacaoId: snapshot.complementoId,
    imagemDetalheId: snapshot.imagemDetalheId,
    ambienteId: 0,
    origem: snapshot.origem,
    statusAnalise: snapshot.dispensado ? "FALHOU" : "CONCLUIDA",
    resultadoComparacao: snapshot.resultado,
    correspondencia: snapshot.correspondencia,
    indicesAchadosRelacionados: snapshot.indicesAchadosRelacionados,
    limitacoes: snapshot.limitacoes,
    dataCriacao: "",
    dispensadoEm: snapshot.dispensado ? "dispensado" : null,
  });
}

/** Esclarecimentos que ficam como limitação no relatório: só o mais recente de cada ponto conta. */
export function resumoEsclarecimentos(analise: Pick<AnaliseVistoria, "complementos"> | null | undefined): {
  inconclusivos: number;
  dispensados: number;
} {
  const ultimoPorPonto = new Map<string, ComplementoAnaliseSnapshot>();
  for (const snapshot of analise?.complementos ?? []) {
    ultimoPorPonto.set(`${snapshot.origem.imagemId}:${snapshot.origem.indiceAchado}`, snapshot);
  }
  let inconclusivos = 0;
  let dispensados = 0;
  for (const snapshot of ultimoPorPonto.values()) {
    if (snapshot.dispensado) dispensados += 1;
    else if (snapshot.resultado === "INCONCLUSIVO" || (snapshot.correspondencia != null && snapshot.correspondencia !== "MESMA_REGIAO")) {
      inconclusivos += 1;
    }
  }
  return { inconclusivos, dispensados };
}

/** Origem de retorno na URL: só "imagem-índice" numérico, nunca texto livre. */
export function formatarOrigem(origem: Pick<ReferenciaAchado, "imagemId" | "indiceAchado">): string {
  return `${origem.imagemId}-${origem.indiceAchado}`;
}

export function lerOrigem(valor: string | null | undefined): { imagemId: number; indiceAchado: number } | null {
  const partes = /^(\d+)-(\d+)$/.exec(valor ?? "");
  if (!partes) return null;
  const imagemId = Number(partes[1]);
  return imagemId > 0 ? { imagemId, indiceAchado: Number(partes[2]) } : null;
}

/** O apontamento que contém a origem: o representante pode mudar na reconsolidação, a origem não. */
export function apontamentoDaOrigem(
  apontamentos: readonly Apontamento[],
  origem: Pick<ReferenciaAchado, "imagemId" | "indiceAchado">,
): Apontamento | undefined {
  const igual = (alvo: Pick<ReferenciaAchado, "imagemId" | "indiceAchado"> | null | undefined) =>
    alvo?.imagemId === origem.imagemId && alvo.indiceAchado === origem.indiceAchado;
  return apontamentos.find((a) => igual(a.referenciaComplemento))
    ?? apontamentos.find((a) => a.membros.some(igual));
}
