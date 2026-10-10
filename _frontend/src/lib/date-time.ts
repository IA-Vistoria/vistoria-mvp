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

