/**
 * Prazos para reclamar como informação geral (decisão 9 da spec, A08). O app não
 * calcula data-limite individual: a contagem depende da entrega efetiva do imóvel,
 * que o app não registra, e não de datas de agendamento, foto ou formalização.
 * Data de entrega própria fica para um incremento separado.
 */
export interface FonteLegal {
  nome: string;
  url: string;
}

export const FONTES_LEGAIS: FonteLegal[] = [
  { nome: "Código de Defesa do Consumidor (Lei 8.078/1990)", url: "https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm" },
  { nome: "Código Civil (Lei 10.406/2002)", url: "https://www.planalto.gov.br/ccivil_03/leis/2002/l10406compilada.htm" },
];

export interface PrazoGeral {
  titulo: string;
  texto: string;
}

export const PRAZOS_GERAIS: PrazoGeral[] = [
  {
    titulo: "Defeitos aparentes",
    texto: "O CDC (art. 26, II e § 1º) prevê 90 dias contados da entrega efetiva do imóvel. "
      + "Essa data é a da sua entrega, que o app não registra; por isso ele não calcula esse prazo para você.",
  },
  {
    titulo: "Defeitos ocultos",
    texto: "Os 90 dias contam a partir de quando o defeito se manifesta (CDC, art. 26, § 3º).",
  },
  {
    titulo: "Solidez e segurança da construção",
    texto: "O Código Civil (art. 618) prevê a responsabilidade da construtora por 5 anos.",
  },
  {
    titulo: "Garantias de cada sistema",
    texto: "Impermeabilização, instalações e outros sistemas seguem o Manual do Proprietário da construtora.",
  },
];

export const AVISO_PRAZOS =
  "Informação geral, não é orientação jurídica. Cada caso depende das datas e documentos do seu contrato; "
  + "em caso de dúvida, procure um advogado ou o Procon.";
