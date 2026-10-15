import { rotuloCategoria } from "./photo-reply";
import { ROTULOS_ELEMENTO } from "./room-checklist";
import type { AchadoIa } from "./types";
import { normalizarTipo } from "./verification-options";

/**
 * Pergunta da verificação guiada montada só com textos da aplicação (AD-014).
 * `perguntaVerificacao`, `mensagemGuiada` e `descricao` do provider nunca viram
 * instrução: a categoria escolhe o template e o elemento só entra quando é um
 * código conhecido do catálogo.
 */
type AchadoPergunta = Pick<AchadoIa, "tipo"> & { categoriaCodigo?: string | null };

const CATEGORIAS_UMIDADE = ["UMIDADE_INFILTRACAO", "UMIDADE_OU_MOFO_APARENTE", "MOFO", "MOFO_APARENTE"];
const CATEGORIAS_FISSURA = ["FISSURA", "FISSURA_APARENTE", "TRINCA"];
const TERMOS_UMIDADE = ["umidade", "infiltracao", "mofo", "bolor"];
const TERMOS_FISSURA = ["fissura", "trinca", "rachadura"];

function grupo(achado: AchadoPergunta): "umidade" | "fissura" | null {
  const codigo = achado.categoriaCodigo?.trim().toUpperCase();
  if (codigo && CATEGORIAS_UMIDADE.includes(codigo)) return "umidade";
  if (codigo && CATEGORIAS_FISSURA.includes(codigo)) return "fissura";
  if (codigo) return null;
  const tipo = normalizarTipo(achado.tipo ?? "");
  if (TERMOS_UMIDADE.some((termo) => tipo.includes(termo))) return "umidade";
  if (TERMOS_FISSURA.some((termo) => tipo.includes(termo))) return "fissura";
  return null;
}

function noElemento(elemento: string | null | undefined): string {
  const codigo = elemento?.trim().toUpperCase();
  return codigo && Object.hasOwn(ROTULOS_ELEMENTO, codigo) ? ` em ${ROTULOS_ELEMENTO[codigo]}` : "";
}

/**
 * Defeito do playbook inferido do achado quando o apontamento não traz um código conhecido (fixtures e vistorias
 * sem `apontamentos` consolidados). Na API real o backend já envia `TipoDefeito`, que tem precedência.
 */
export function defeitoDoAchado(achado: AchadoPergunta | null): "UMIDADE_MOFO" | "TRINCA_FISSURA" | null {
  const tipo = achado ? grupo(achado) : null;
  return tipo === "umidade" ? "UMIDADE_MOFO" : tipo === "fissura" ? "TRINCA_FISSURA" : null;
}

export function perguntaVerificacao(achado: AchadoPergunta | null, elemento?: string | null): string {
  const onde = noElemento(elemento);
  const tipo = achado ? grupo(achado) : null;
  if (tipo === "umidade") return `Encoste a mão na área marcada${onde}: está úmida ou só escurecida?`;
  if (tipo === "fissura") return `Olhe de perto a área marcada${onde}: a fissura está como aparece na foto?`;
  const rotulo = achado?.categoriaCodigo ? rotuloCategoria(achado.categoriaCodigo) : null;
  const ponto = rotulo ? `o ponto apontado como ${rotulo}` : "o ponto marcado na foto";
  return `Confira no local ${ponto}${onde}. Você confirma o que a foto mostra?`;
}

export interface ObservacaoAtribuida {
  rotulo: string;
  texto: string;
}

/** Descrição do provider exibida como citação atribuída, nunca como pergunta ou comando. */
export function observacaoDaAnalise(achado: Pick<AchadoIa, "descricao"> | null): ObservacaoAtribuida | null {
  const texto = achado?.descricao?.trim();
  return texto ? { rotulo: "Descrição da análise automática", texto } : null;
}
