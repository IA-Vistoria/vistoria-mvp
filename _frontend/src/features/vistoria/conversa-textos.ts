/** Textos controlados pela aplicação; nenhum deles é enviado ao provider visual. */
export const TEXTOS_FOTO = {
  analisando: "Estou analisando esta foto…",
  falha: "Não consegui analisar esta foto agora.",
  neutra: "Analisei esta foto.",
  insuficiente: "Essa ficou difícil de analisar. Tente de novo com mais luz e enquadrando a área inteira.",
  incerta: "Há sinais incertos nesta foto. Envie uma foto mais próxima e bem iluminada para confirmar.",
  novaVisaoGeral: "Tire outra foto da visão geral com boa luz e enquadre a área inteira.",
  detalheAchado: "Registre uma foto de detalhe da área apontada, com boa luz e sem cortar a região.",
} as const;

const SEM_ACHADOS = [
  "Não identifiquei sinais de problemas na área visível desta foto. Isso não avalia o ambiente inteiro.",
  "Nesta foto, não apareceram sinais de problemas na área visível. O restante do ambiente ainda precisa ser conferido.",
] as const;

export function textoSemAchados(indiceFoto = 0): string {
  return SEM_ACHADOS[Math.abs(indiceFoto) % SEM_ACHADOS.length];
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

export function aberturaCaptura(ambiente: string, jaTemFotos: boolean): string {
  const artigo = /^(Sala|Cozinha|Su|Área|Sacada|Garagem)/.test(ambiente) ? "a" : "o";
  const nome = ambiente.toLowerCase();
  return jaTemFotos
    ? `Você pode continuar fotografando ${artigo} ${nome} enquanto as análises são consultadas.`
    : `Vamos fotografar ${artigo} ${nome}. Comece pela visão geral: fotografe cada parede inteira, o piso e o teto.`;
}

export function aberturaVerificacao(respondidos: number, total: number): string {
  return respondidos > 0
    ? `Você já conferiu ${respondidos} de ${total}. Vamos continuar de onde parou.`
    : "Vou mostrar, um de cada vez, o que notei nas fotos. Você confirma ou corrige cada item.";
}
