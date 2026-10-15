const FUSO_VISTORIA = "America/Sao_Paulo";

// Novas vistorias usam UTC, mas a API serializa LocalDateTime sem offset.
// Registros legados gravados em outro fuso não podem ser distinguidos aqui.
export function formatarDataVistoria(valor: string): string {
  const comFuso = /(?:Z|[+-]\d{2}:\d{2})$/i.test(valor) ? valor : `${valor}Z`;
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO_VISTORIA,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(comFuso));
}

export function formatarDataHoraVistoria(valor: string): string {
  const comFuso = /(?:Z|[+-]\d{2}:\d{2})$/i.test(valor) ? valor : `${valor}Z`;
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO_VISTORIA,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(comFuso));
}


// ---------- Horário agendado: sempre no fuso da vistoria ----------
// O campo "YYYY-MM-DDTHH:mm" é lido e escrito no fuso de São Paulo — o mesmo em que o app e o PDF
// exibem —, e não no fuso do aparelho. Sem isso, quem agenda fora de UTC-3 vê o horário "andar".

const CAMPO = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

function partesEmSaoPaulo(instante: Date) {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSO_VISTORIA, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(instante);
  const valor = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? "";
  return { ano: valor("year"), mes: valor("month"), dia: valor("day"), hora: valor("hour"), minuto: valor("minute") };
}

/** Diferença (ms) entre o relógio de São Paulo e o UTC naquele instante (ex.: −3 h). */
function deslocamentoEmSaoPaulo(instante: Date): number {
  const p = partesEmSaoPaulo(instante);
  const comoUtc = Date.UTC(Number(p.ano), Number(p.mes) - 1, Number(p.dia), Number(p.hora), Number(p.minuto));
  return comoUtc - Math.floor(instante.getTime() / 60000) * 60000;
}

/** Valor do campo (horário de São Paulo) → ISO em UTC para a API; vazio ou inválido → null. */
export function isoDoHorarioDaVistoria(valorCampo: string): string | null {
  const m = CAMPO.exec(valorCampo ?? "");
  if (!m) return null;
  const comoUtc = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]));
  const instante = new Date(comoUtc - deslocamentoEmSaoPaulo(new Date(comoUtc)));
  return isNaN(instante.getTime()) ? null : instante.toISOString();
}

/** ISO da API (com ou sem offset; sem offset = UTC) → valor do campo no horário de São Paulo. */
export function valorDoCampoDaVistoria(iso: string | null | undefined): string {
  if (!iso) return "";
  const comFuso = /(?:Z|[+-]\d{2}:\d{2})$/i.test(iso) ? iso : `${iso}Z`;
  const instante = new Date(comFuso);
  if (isNaN(instante.getTime())) return "";
  const p = partesEmSaoPaulo(instante);
  return `${p.ano}-${p.mes}-${p.dia}T${p.hora}:${p.minuto}`;
}

const SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function diaDaSemana(data: string): number {
  const [a, m, d] = data.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d)).getUTCDay();
}

/** "Sex, 16 de out · 10:30" — confirmação do agendamento em português. */
export function resumoDoHorarioDaVistoria(valorCampo: string): string {
  const m = CAMPO.exec(valorCampo ?? "");
  if (!m) return "";
  const data = `${m[1]}-${m[2]}-${m[3]}`;
  return `${SEMANA[diaDaSemana(data)]}, ${Number(m[3])} de ${MESES[Number(m[2]) - 1]} · ${m[4]}:${m[5]}`;
}

export interface DiaParaAgendar {
  data: string;
  rotulo: string;
  dia: string;
  mes: string;
}

/** Próximos `quantidade` dias a partir de hoje no calendário de São Paulo. */
export function diasParaAgendar(agora: Date, quantidade: number): DiaParaAgendar[] {
  const hoje = partesEmSaoPaulo(agora);
  const base = Date.UTC(Number(hoje.ano), Number(hoje.mes) - 1, Number(hoje.dia));
  return Array.from({ length: quantidade }, (_, i) => {
    const d = new Date(base + i * 86_400_000);
    const data = d.toISOString().slice(0, 10);
    return {
      data,
      rotulo: i === 0 ? "Hoje" : i === 1 ? "Amanhã" : SEMANA[d.getUTCDay()],
      dia: String(d.getUTCDate()),
      mes: MESES[d.getUTCMonth()],
    };
  });
}
