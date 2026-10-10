const FUSO_VISTORIA = "America/Sao_Paulo";

export interface PrazoReclamacaoInfo {
  dataLimiteFormatada: string;
  expirado: boolean;
  mensagemHome: string;
}

export function calcularPrazoReclamacao(
  vistoria: { dataVistoria?: string | null; dataConclusao?: string | null },
  agora = new Date(),
): PrazoReclamacaoInfo | null {
  const base = vistoria.dataVistoria || vistoria.dataConclusao;
  if (!base) return null;

  const comFuso = /(?:Z|[+-]\d{2}:\d{2})$/i.test(base) ? base : `${base}Z`;
  const dataBase = new Date(comFuso);
  if (isNaN(dataBase.getTime())) return null;

  // Extrair dia, mês e ano no fuso America/Sao_Paulo
  const formatador = new Intl.DateTimeFormat("en-US", {
    timeZone: FUSO_VISTORIA,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  });
  const partes = formatador.formatToParts(dataBase);
  let ano = 0;
  let mes = 0;
  let dia = 0;
  for (const part of partes) {
    if (part.type === "year") ano = Number(part.value);
    if (part.type === "month") mes = Number(part.value);
    if (part.type === "day") dia = Number(part.value);
  }

  // base + 90 dias
  // Usamos UTC com os componentes de SP para somar exatamente 90 dias civis
  const dataLimite = new Date(Date.UTC(ano, mes - 1, dia + 90));

  const pad = (n: number) => String(n).padStart(2, "0");
  const dataLimiteFormatada = `${pad(dataLimite.getUTCDate())}/${pad(dataLimite.getUTCMonth() + 1)}/${dataLimite.getUTCFullYear()}`;

  // Para verificar expiração em relação a agora:
  const partesAgora = formatador.formatToParts(agora);
  let anoAgora = 0;
  let mesAgora = 0;
  let diaAgora = 0;
  for (const part of partesAgora) {
    if (part.type === "year") anoAgora = Number(part.value);
    if (part.type === "month") mesAgora = Number(part.value);
    if (part.type === "day") diaAgora = Number(part.value);
  }
  const hoje = new Date(Date.UTC(anoAgora, mesAgora - 1, diaAgora));

  const expirado = hoje.getTime() > dataLimite.getTime();
  const mensagemHome = expirado
    ? `Prazo de 90 dias encerrado em ${dataLimiteFormatada}`
    : `Prazo para defeitos aparentes: até ${dataLimiteFormatada}`;

  return {
    dataLimiteFormatada,
    expirado,
    mensagemHome,
  };
}
