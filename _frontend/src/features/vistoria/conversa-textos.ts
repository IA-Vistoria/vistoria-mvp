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

/**
 * Partes faladas de cada elemento. Elementos compostos ("piso e rodapé") viram duas partes para a lista
 * sair com vírgulas e um "e" só no fim, sem "o piso e os rodapés e as tomadas e…".
 */
export const NOMES_ELEMENTOS_FALA: Record<string, readonly string[]> = {
  PAREDES: ["as paredes"],
  TETO_FORRO: ["o forro do teto"],
  PISO_RODAPE: ["o piso", "os rodapés"],
  JANELA_ESQUADRIA: ["as janelas", "as esquadrias"],
  PORTA: ["as portas"],
  TOMADAS_INTERRUPTORES: ["as tomadas", "os interruptores"],
  BANCADA_CUBA: ["a bancada", "a cuba"],
  REJUNTE_REVESTIMENTO: ["o revestimento", "o rejunte"],
  PONTOS_AGUA_GAS: ["os pontos de água e gás"],
  BOX_VEDACAO: ["o box", "a vedação"],
  RALO_CAIMENTO: ["o ralo", "o caimento do piso"],
  LOUCAS_METAIS: ["as louças", "os metais"],
  TANQUE: ["o tanque"],
  GUARDA_CORPO: ["o guarda-corpo"],
  QUADRO_ELETRICO: ["o quadro elétrico"],
  INTERFONE: ["o interfone"],
};

function listaFalada(partes: readonly string[]): string {
  if (partes.length <= 1) return partes[0] ?? "";
  return `${partes.slice(0, -1).join(", ")} e ${partes[partes.length - 1]}`;
}

export function formatarElementosVisiveis(elementos?: (string | null | undefined)[]): string | null {
  if (!elementos || elementos.length === 0) return null;
  const partes = Array.from(new Set(
    elementos
      .filter((e): e is string => Boolean(e && e.trim()))
      .flatMap((e) => NOMES_ELEMENTOS_FALA[e.trim().toUpperCase()] ?? []),
  ));
  return partes.length === 0 ? null : listaFalada(partes);
}

/** "o tanque" é singular; lista ("x e y") ou artigo plural ("as paredes") pede "estão". */
function ehPlural(texto: string): boolean {
  return /^(os|as)\s/i.test(texto.trim()) || /,| e /.test(texto);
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
    if (variante === 1) {
      const verbo = ehPlural(elementosFormatados) ? "estão visíveis" : "está visível";
      return `Foto registrada. ${comPrimeiraMaiuscula(elementosFormatados)} ${verbo}; não encontrei indícios de problemas nesta foto.`;
    }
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

/** Nome no meio da frase: só a primeira palavra (substantivo comum) vai para minúscula; "Pedro" e "1" ficam. */
function nomeNaFrase(ambiente: string): string {
  const nome = ambiente.trim();
  const [primeira, ...resto] = nome.split(/\s+/);
  return [primeira.toLowerCase(), ...resto].join(" ");
}

export function aberturaCaptura(ambiente: string, jaTemFotos: boolean): string {
  const artigo = artigoDoAmbiente(ambiente);
  if (jaTemFotos) {
    const de = artigo ? `d${artigo} ${nomeNaFrase(ambiente)}` : `de ${ambiente.trim()}`;
    return `Estas são as fotos que você já enviou ${de}. Continue de onde parou.`;
  }
  // A instrução de visão geral vem logo a seguir (roteiro vivo); aqui entra só a dica que mais melhora a análise.
  const alvo = artigo ? ` ${artigo} ${nomeNaFrase(ambiente)}` : `: ${ambiente.trim()}`;
  return `Vamos fotografar${alvo}. Comece pela visão geral, com as luzes acesas e as cortinas abertas.`;
}

/** Fechamento de um ambiente e convite ao próximo, na verificação guiada. */
export function trocaDeAmbiente(atual: string, proximo: string): { fechamento: string; proximo: string } {
  const artigo = artigoDoAmbiente(proximo);
  return {
    fechamento: `${atual.trim()}: conferência concluída`,
    proximo: artigo ? `Agora vamos para ${artigo} ${nomeNaFrase(proximo)}.` : `Agora vamos para: ${proximo.trim()}.`,
  };
}

export function aberturaVerificacao(respondidos: number, total: number): string {
  return respondidos > 0
    ? `Você já conferiu ${respondidos} de ${total}. Vamos continuar de onde parou.`
    : "Vou mostrar, um de cada vez, o que notei nas fotos. Você confirma ou corrige cada item.";
}
