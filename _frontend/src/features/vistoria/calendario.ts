export interface GerarIcsParams {
  id: number;
  endereco: string;
  inicio: string;
  urlApp?: string;
}

export function escaparTextoIcs(texto: string): string {
  return texto
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

export function formatarDataIcsUtc(data: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const ano = data.getUTCFullYear();
  const mes = pad(data.getUTCMonth() + 1);
  const dia = pad(data.getUTCDate());
  const hora = pad(data.getUTCHours());
  const min = pad(data.getUTCMinutes());
  const seg = pad(data.getUTCSeconds());
  return `${ano}${mes}${dia}T${hora}${min}${seg}Z`;
}

export function gerarIcs({ id, endereco, inicio, urlApp }: GerarIcsParams): string {
  const comFuso = /(?:Z|[+-]\d{2}:\d{2})$/i.test(inicio) ? inicio : `${inicio}Z`;
  const dtInicio = new Date(comFuso);
  const dtFim = new Date(dtInicio.getTime() + 2 * 60 * 60 * 1000); // 2 horas depois
  const dtStamp = formatarDataIcsUtc(new Date());

  const inicioUtc = formatarDataIcsUtc(dtInicio);
  const fimUtc = formatarDataIcsUtc(dtFim);

  const summary = escaparTextoIcs(`Vistoria de entrega · ${endereco}`);
  const link = urlApp || (typeof window !== "undefined" ? `${window.location.origin}/imovel/${id}/ambientes` : `https://app.vistoriapredial.com.br/imovel/${id}/ambientes`);
  const descricao = escaparTextoIcs(
    `Vistoria de entrega do imóvel.\n\nDicas importantes:\n- Leve o celular totalmente carregado\n- Verifique se a energia elétrica e a água estão ligadas\n- Teste torneiras, tomadas e esquadrias\n- Fotografe cada ambiente com boa iluminação\n\nAcesse o aplicativo para registrar as fotos:\n${link}`,
  );

  const linhas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Vistoria Predial//BR",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:vistoria-${id}@vistoria-app`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${inicioUtc}`,
    `DTEND:${fimUtc}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${descricao}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "DESCRIPTION:Lembrete de vistoria de entrega (amanhã)",
    "TRIGGER:-P1D",
    "END:VALARM",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "DESCRIPTION:Lembrete de vistoria de entrega (em 2 horas)",
    "TRIGGER:-PT2H",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return linhas.join("\r\n") + "\r\n";
}

export function baixarIcs(params: GerarIcsParams): void {
  const conteudo = gerarIcs(params);
  const blob = new Blob([conteudo], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `vistoria-${params.id}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  // Revogação atrasada para evitar problemas no Safari iOS
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60_000);
}
