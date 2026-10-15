export interface OnboardingSlide {
  eyebrow: string;
  title: string;
  body: string;
  foot: string;
  cta: string;
}

// Texto alinhado às telas 02–04 do protótipo oficial v1.
// O cta do último slide muda de "Criar minha conta" pra "Começar": aqui o
// cadastro já aconteceu antes do onboarding (auth real), diferente do
// protótipo, que não autentica de verdade.
export const ONBOARDING_SLIDES: OnboardingSlide[] = [
  {
    eyebrow: "",
    title: "Você fotografa, eu analiso.",
    body: "A análise identifica indícios visíveis nas fotos, como rachadura, mofo, infiltração e falta de acabamento. Confira os pontos no local; se algo não ficar claro, registre outro ângulo ou sua dúvida.",
    foot: "",
    cta: "Continuar",
  },
  {
    eyebrow: "",
    title: "Um roteiro, ambiente por ambiente.",
    body: "No dia da chave eu te guio foto por foto, e a gente confere tudo ainda no imóvel.",
    foot: "",
    cta: "Continuar",
  },
  {
    eyebrow: "",
    title: "Sua foto vira documento.",
    body: "O relatório sai em PDF, com foto, descrição e data, para você reunir seus registros e enviar quando decidir.",
    foot: "",
    cta: "Começar",
  },
];
