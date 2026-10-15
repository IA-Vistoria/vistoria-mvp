/** Textos controlados pela aplicação; nenhum deles é enviado ao provider visual. */
export const TEXTOS_FOTO = {
  analisando: "Estou analisando esta foto…",
  falha: "Não consegui analisar esta foto agora.",
  neutra: "Analisei esta foto.",
  insuficiente: "Essa foto ficou um pouco difícil de avaliar com precisão. Consegue acender a luz ou aproximar um pouco mais e tentar novamente?",
  /** Só explica o que houve; a ordem de refazer vem da instrução viva (`novaVisaoGeral`), sem repetir na bolha anterior. */
  insuficienteGeral: "Essa foto ficou difícil de avaliar: não deu para ver o ambiente inteiro com clareza.",
  incerta: "Há sinais incertos nesta foto. Envie uma foto mais próxima e bem iluminada para confirmar.",
  novaVisaoGeral: "Refaça a visão geral com a luz acesa, mostrando o ambiente inteiro e sem cortar paredes, piso e teto.",
  detalheAchado: "Há um ponto indicado para conferir. Fotografe-o em detalhe, com boa iluminação.",
} as const;

/** Textos do esclarecimento por foto: assistidos, sem afirmar certeza nem resolução. */
export const TEXTOS_COMPLEMENTO = {
  emAnalise: "Estou comparando as duas fotos do ponto…",
  reforcado: "O detalhe reforça o indício nas fotos. A conferência continua sendo sua.",
  naoSustentado: "O detalhe não sustenta o indício inicial; isso não descarta um problema. A conferência continua sendo sua.",
  inconclusivo: "Ainda não foi possível esclarecer este ponto.",
  insuficiente: "Ainda não foi possível esclarecer este ponto: o detalhe ficou difícil de avaliar. Tente outra foto mais perto do ponto e com boa luz.",
  outraRegiao: "Ainda não foi possível esclarecer este ponto: o detalhe parece mostrar outra região. Tente fotografar exatamente o ponto indicado.",
  falha: "Não consegui comparar as fotos agora. Você pode tentar de novo ou seguir sem este esclarecimento.",
  dispensado: "Este ponto segue sem este esclarecimento; a foto continua registrada no relatório.",
} as const;

export const NOMES_ELEMENTOS_FALA: Record<string, string> = {
  PAREDES: "as paredes",
  TETO_FORRO: "o forro do teto",
  PISO_RODAPE: "o piso e os rodapés",
  JANELA_ESQUADRIA: "as janelas e esquadrias",
  PORTA: "as portas",
  TOMADAS_INTERRUPTORES: "os pontos elétricos e tomadas",
  BANCADA_CUBA: "a bancada e cuba",
  REJUNTE_REVESTIMENTO: "o revestimento e rejunte",
  PONTOS_AGUA_GAS: "os pontos de água e gás",
  BOX_VEDACAO: "o box e vedação",
  RALO_CAIMENTO: "o ralo e caimento",
  LOUCAS_METAIS: "as louças e metais",
  TANQUE: "o tanque",
  GUARDA_CORPO: "o guarda-corpo",
  QUADRO_ELETRICO: "o quadro elétrico",
  INTERFONE: "o interfone",
};

export function formatarElementosVisiveis(elementos?: (string | null | undefined)[]): string | null {
  if (!elementos || elementos.length === 0) return null;
  const nomes = Array.from(new Set(
    elementos
      .filter((e): e is string => Boolean(e && e.trim()))
      .map((e) => NOMES_ELEMENTOS_FALA[e.trim().toUpperCase()])
      .filter((nome): nome is string => typeof nome === "string")
  ));
  if (nomes.length === 0) return null;
  if (nomes.length === 1) return nomes[0];
  if (nomes.length === 2) return `${nomes[0]} e ${nomes[1]}`;
  return `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
}

const SEM_ACHADOS = [
  "Foto registrada. Não identifiquei apontamentos visuais na área mostrada.",
  "Foto registrada. Não encontrei indícios visuais de problemas nesta imagem.",
  "Foto registrada. Nada chamou atenção na área que aparece aqui.",
] as const;

function comPrimeiraMaiuscula(texto: string): string {
  return `${texto.charAt(0).toUpperCase()}${texto.slice(1)}`;
}

/** A variante vem do índice da foto, então duas fotos seguidas nunca recebem a mesma fala. */
export function textoSemAchados(indiceFoto = 0, elementosFormatados?: string | null): string {
  const variante = Math.abs(indiceFoto) % 3;
  if (elementosFormatados) {
    if (variante === 0) return `Foto registrada. Consegui ver ${elementosFormatados}; não identifiquei apontamentos nesta imagem.`;
    if (variante === 1) return `Foto registrada. ${comPrimeiraMaiuscula(elementosFormatados)} estão visíveis; não encontrei indícios de problemas nesta foto.`;
    return `Foto registrada. Vi ${elementosFormatados} e nada chamou atenção por aqui.`;
  }
  return SEM_ACHADOS[variante];
}

export function saudacao(nome: string | null, indiceMensagem: number, frase: string): string {
  const primeiro = nome?.trim();
  return primeiro && indiceMensagem >= 0 && indiceMensagem % 3 === 0
    ? `${primeiro}, ${frase.charAt(0).toLowerCase()}${frase.slice(1)}`
    : frase;
}

export function textoAnalisesEmAndamento(quantidade: number): string {
  return `Analisando ${quantidade} ${quantidade === 1 ? "foto" : "fotos"}, pode continuar.`;
}

const AMBIENTES_FEMININOS = new Set([
  "sala", "cozinha", "suite", "varanda", "lavanderia", "despensa", "entrada", "piscina", "churrasqueira", "edicula",
  "copa", "area", "sacada", "garagem", "adega", "academia", "biblioteca", "brinquedoteca", "quadra", "cobertura",
  "recepcao", "rua", "calcada", "fachada", "escada",
]);
const AMBIENTES_MASCULINOS = new Set([
  "quarto", "banheiro", "hall", "escritorio", "lavabo", "closet", "jardim", "terraco", "corredor", "deposito",
  "salao", "living", "quintal", "pavimento", "mezanino", "porao", "sotao", "elevador", "estacionamento",
]);

/**
 * Artigo do nome do ambiente pela primeira palavra (sem acento nem caixa). Nome desconhecido devolve `null`:
 * a fala fica neutra em vez de arriscar "o varanda".
 */
export function artigoDoAmbiente(nome: string): "o" | "a" | null {
  const primeira = nome.trim().normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().split(/\s+/)[0] ?? "";
  if (AMBIENTES_FEMININOS.has(primeira)) return "a";
  if (AMBIENTES_MASCULINOS.has(primeira)) return "o";
  return null;
}

export function aberturaCaptura(ambiente: string, jaTemFotos: boolean): string {
  const artigo = artigoDoAmbiente(ambiente);
  const alvo = artigo ? ` ${artigo} ${ambiente.trim().toLowerCase()}` : `: ${ambiente.trim()}`;
  return jaTemFotos
    ? `Você pode continuar fotografando${alvo} enquanto as análises são consultadas.`
    : `Vamos fotografar${alvo}. Comece pela visão geral: fotografe cada parede inteira, o piso e o teto.`;
}

export function aberturaVerificacao(respondidos: number, total: number): string {
  return respondidos > 0
    ? `Você já conferiu ${respondidos} de ${total}. Vamos continuar de onde parou.`
    : "Vou mostrar, um de cada vez, o que notei nas fotos. Você confirma ou corrige cada item.";
}
