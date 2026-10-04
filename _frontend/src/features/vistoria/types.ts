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
}

export interface CriarVistoriaRequest {
  endereco: string;
  tipoImovel: TipoImovel;
  ambientes: AmbienteRoteiro[];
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
}

export const TIPO_IMOVEL_LABEL: Record<TipoImovel, string> = {
  CASA: "Casa",
  APARTAMENTO: "Apartamento",
  COMERCIAL: "Comercial",
  OUTRO: "Outro",
};
