import type { VistoriaResponse } from "@/features/vistoria/types";

const FUSO_VISTORIA = "America/Sao_Paulo";

export function isAgendada(vistoria: VistoriaResponse, agora = new Date()): boolean {
  if (vistoria.status !== "EM_RASCUNHO") return false;
  if (vistoria.imagens && vistoria.imagens.length > 0) return false;
  if (!vistoria.dataVistoria) return false;
  const d = new Date(vistoria.dataVistoria);
  return !isNaN(d.getTime()) && d.getTime() > agora.getTime();
}

export function classificarVistorias(
  vistoriasNaoFormalizadas: VistoriaResponse[],
  agora = new Date(),
): {
  ativas: VistoriaResponse[];
  agendadas: VistoriaResponse[];
  proxima: VistoriaResponse | null;
} {
  const ativas: VistoriaResponse[] = [];
  const agendadas: VistoriaResponse[] = [];

  for (const v of vistoriasNaoFormalizadas) {
    if (isAgendada(v, agora)) {
      agendadas.push(v);
    } else {
      ativas.push(v);
    }
  }

  // Ordenar agendadas pela dataVistoria mais próxima
  agendadas.sort((a, b) => {
    const timeA = a.dataVistoria ? new Date(a.dataVistoria).getTime() : Infinity;
    const timeB = b.dataVistoria ? new Date(b.dataVistoria).getTime() : Infinity;
    return timeA - timeB;
  });

  const proxima = agendadas.length > 0 ? agendadas[0] : null;

  return { ativas, agendadas, proxima };
}

export function formatarCartaoProxima(valorIso: string): {
  dia: string;
  mes: string;
  hora: string;
  linha: string;
} {
  const comFuso = /(?:Z|[+-]\d{2}:\d{2})$/i.test(valorIso) ? valorIso : `${valorIso}Z`;
  const data = new Date(comFuso);

  const dia = new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO_VISTORIA,
    day: "numeric",
  }).format(data);

  const mesRaw = new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO_VISTORIA,
    month: "short",
  }).format(data);
  const mes = mesRaw.replace(".", "").trim();

  const hora = new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO_VISTORIA,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(data);

  return {
    dia,
    mes,
    hora,
    // dataVistoria é o agendamento da vistoria; a entrega efetiva o app não registra.
    linha: `${dia} ${mes} · vistoria agendada às ${hora}`,
  };
}
