export type TipoImovel = "CASA" | "APARTAMENTO" | "COMERCIAL" | "OUTRO";

export type TipoAmbiente =
  | "ENTRADA"
  | "SALA"
  | "COZINHA"
  | "BANHEIRO"
  | "QUARTO"
  | "AREA_SERVICO"
  | "VARANDA"
  | "GARAGEM"
  | "AREA_EXTERNA"
  | "ESCRITORIO"
  | "OUTRO";

export type VistoriaStatus =
  | "EM_RASCUNHO"
  | "AGUARDANDO_IA"
  | "FALHA_IA"
  | "REVISAO_PENDENTE"
  | "RELATORIO_DISPONIVEL";

export type CategoriaEvidencia = "VISAO_GERAL" | "DETALHE";

export type StatusAnaliseImagem = "PENDENTE" | "PROCESSANDO" | "CONCLUIDA" | "FALHOU";

export type ResultadoAnalise = "APROVADO" | "APROVADO_COM_RESSALVAS" | "NAO_APROVADO" | "INCONCLUSIVO";

export type GravidadeAchado = "BAIXA" | "MEDIA" | "ALTA" | "CRITICA";

export type ConfiancaAchado = "BAIXA" | "MEDIA" | "ALTA";

export type DecisaoRevisao =
  | "CONCORDO"
  | "CONTESTO"
  | "CONTEXTO_ADICIONAL"
  | "CONFIRMADO"
  | "CORRIGIDO"
  | "REJEITADO";

export interface AmbienteRoteiro {
  id?: number;
  tipo: TipoAmbiente;
  nome: string;
}

export interface AmbienteVistoria {
  id: number;
  tipo: TipoAmbiente;
  nome: string;
  ordem: number;
  elementosSugeridos?: string[];
  elementosDispensados?: string[];
}

export interface CriarVistoriaRequest {
  endereco: string;
  tipoImovel: TipoImovel;
  ambientes: AmbienteRoteiro[];
  dataVistoria?: string | null;
}

export interface AtualizarRoteiroRequest {
  version: number;
  tipoImovel: TipoImovel;
  ambientes: AmbienteRoteiro[];
}

export interface ImagemVistoria {
  id: number;
  ambienteId: number | null;
  ambienteNome: string | null;
  categoria: CategoriaEvidencia;
  protocoloItem: string | null;
  dataUpload: string;
  conteudoUrl: string;
  statusAnalise: StatusAnaliseImagem;
  elementoAlvo?: string | null;
}

export interface OpcaoRespostaIa {
  rotulo: string;
  decisao: DecisaoRevisao;
  contexto?: string | null;
}

export interface AchadoIa {
  indice: number;
  criterio: string | null;
  area: string;
  tipo: string;
  descricao: string;
  evidencia: string;
  impacto: string | null;
  gravidade: string;
  gravidadeNormalizada: GravidadeAchado | null;
  confianca: string;
  confiancaNormalizada: ConfiancaAchado | null;
  recomendacao: string;
  localizacao: string | null;
  mensagemGuiada: string | null;
  areaMarcada: AreaMarcada | null;
  categoriaCodigo?: string | null;
  perguntaVerificacao?: string | null;
  opcoesResposta?: OpcaoRespostaIa[] | null;
}

export interface AreaMarcada {
  x: number;
  y: number;
  largura: number;
  altura: number;
}

/** Referência emitida pelo backend a um achado da análise individual de uma foto; o cliente só a transporta. */
export interface ReferenciaAchado {
  imagemId: number;
  indiceAchado: number;
  analiseHash: string;
}

export type ResultadoComparacao = "REFORCA_INDICIO" | "NAO_SUSTENTA_INDICIO" | "INCONCLUSIVO";

export type CorrespondenciaRegiao = "MESMA_REGIAO" | "OUTRA_REGIAO" | "INCERTA";

/** Segunda foto ligada a um ponto de origem e o resultado (assistido, nunca definitivo) da comparação. */
export interface ComplementoFotografico {
  id: string;
  solicitacaoId: string;
  imagemDetalheId: number;
  ambienteId: number;
  origem: ReferenciaAchado;
  statusAnalise: StatusAnaliseImagem;
  resultadoComparacao?: ResultadoComparacao | null;
  correspondencia?: CorrespondenciaRegiao | null;
  qualidade?: "SUFICIENTE" | "INSUFICIENTE" | null;
  indicesAchadosRelacionados: number[];
  limitacoes: string[];
  versaoPrompt?: string | null;
  modelo?: string | null;
  dataCriacao: string;
  dataConclusao?: string | null;
  /** Preenchido quando a pessoa seguiu sem este esclarecimento após falha técnica. */
  dispensadoEm?: string | null;
  /** Só nas respostas de envio/replay: versão e estado atuais da vistoria. */
  vistoriaVersion?: number | null;
  vistoriaStatus?: VistoriaStatus | null;
}

export interface CapacidadesCaptura {
  complementoFotografico: boolean;
}

export interface AchadoAnaliseImagem {
  indice: number;
  tipo: string;
  descricao: string;
  gravidade: string | null;
  confianca: string | null;
  localizacao: string | null;
  mensagemGuiada: string | null;
  areaMarcada: AreaMarcada | null;
  categoriaCodigo?: string | null;
  perguntaVerificacao?: string | null;
  opcoesResposta?: OpcaoRespostaIa[] | null;
  /** Ausente em backend antigo: sem ela não há como pedir foto complementar deste ponto. */
  referenciaComplemento?: ReferenciaAchado | null;
}

export interface ImagemAnaliseResponse {
  statusAnalise: StatusAnaliseImagem;
  resumoGeral: string | null;
  qualidade?: "SUFICIENTE" | "INSUFICIENTE" | null;
  orientacaoNovaCaptura?: string | null;
  achados: AchadoAnaliseImagem[];
  /** Resposta curta da IA para a pessoa (prompt v3); ausente em análises antigas. */
  respostaConversa?: string | null;
  /** Elementos de inspeção identificados como visíveis nesta foto. */
  elementosVisiveis?: string[];
}

export interface QualidadeImagem {
  utilizavel: boolean | null;
  nivel: "SUFICIENTE" | "INSUFICIENTE" | null;
  problemas: string[];
}

export interface ImagemAnalise {
  imagemId: number;
  storagePath: string | null;
  identificadorAnalise: string | null;
  ambiente: { id: number; nome: string; categoria: CategoriaEvidencia } | null;
  resumoGeral: string | null;
  limitacoes: string[];
  orientacaoNovaCaptura: string | null;
  qualidade: QualidadeImagem | null;
  achados: AchadoIa[];
}

export interface AmbienteResultado {
  id: number;
  nome: string;
  resultado: ResultadoAnalise;
  motivoResultado: string | null;
}

export interface AnaliseVistoria {
  version: number;
  execucao: { provider: string; modelo: string; versaoPrompt: string; identificadorAnalise: string; concluidaEm: string } | null;
  imagens: ImagemAnalise[];
  ambientes: AmbienteResultado[];
  resultadoGeral: ResultadoAnalise | null;
  motivoResultadoGeral: string | null;
  /** Snapshots das comparações (documento v3); ausente em análises anteriores. */
  complementos?: ComplementoAnaliseSnapshot[];
}

export interface ComplementoAnaliseSnapshot {
  complementoId: string;
  origem: ReferenciaAchado;
  imagemDetalheId: number;
  dispensado: boolean;
  correspondencia: CorrespondenciaRegiao | null;
  resultado: ResultadoComparacao | null;
  indicesAchadosRelacionados: number[];
  limitacoes: string[];
  manifestacoesAnteriores: string | null;
}

export interface RevisaoAchado {
  imagemId: number;
  indiceAchado: number;
  decisao: DecisaoRevisao;
  contexto: string | null;
  tipoCorrigido: string | null;
  revisadoEm: string;
  /** Comparação de foto complementar a que a resposta se refere (quando houver). */
  complementoId?: string | null;
}

export interface MembroApontamento {
  imagemId: number;
  indiceAchado: number;
}

export interface Apontamento {
  id: string;
  ambienteId: number | null;
  ambienteNome: string;
  elemento: string;
  defeito: string;
  titulo: string;
  gravidade: GravidadeAchado;
  confianca: ConfiancaAchado;
  representante: MembroApontamento;
  membros: MembroApontamento[];
  fotos: number[];
  respondido: boolean;
  decisao: string | null;
  /** Origem canônica do ponto para pedir foto complementar (não é o representante). */
  referenciaComplemento?: ReferenciaAchado | null;
  /** Última comparação concluída e não dispensada; a resposta precisa citá-la. */
  complementoAtualId?: string | null;
}

export interface LimpezaPendente {
  ambienteId: number | null;
  ambienteNome: string;
  elementos: string[];
  membros: MembroApontamento[];
}

export interface VistoriaResponse {
  id: number;
  version: number;
  clienteId: number;
  status: VistoriaStatus;
  endereco: string;
  tipoImovel: TipoImovel;
  ambientes: AmbienteVistoria[];
  dataCriacao: string;
  dataConclusao: string | null;
  imagens: ImagemVistoria[];
  analiseIa: AnaliseVistoria | null;
  manifestacoes: RevisaoAchado[];
  relatorioCodigoVerificacao?: string | null;
  apontamentos?: Apontamento[];
  limpezaPendente?: LimpezaPendente[];
  dataVistoria?: string | null;
}

export interface PaginaResponse<T> {
  content: T[];
  pagina: number;
  tamanho: number;
  totalElementos: number;
  totalPaginas: number;
}

export const TIPO_IMOVEL_LABEL: Record<TipoImovel, string> = {
  CASA: "Casa",
  APARTAMENTO: "Apartamento",
  COMERCIAL: "Comercial",
  OUTRO: "Outro",
};
