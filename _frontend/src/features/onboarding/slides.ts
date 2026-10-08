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
    body: "Eu aponto rachadura, mofo, infiltração e falta de acabamento nas suas fotos.",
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
    body: "O relatório sai em PDF, com foto, descrição e data, pronto para enviar antes de assinar o recebimento.",
    foot: "",
    cta: "Começar",
  },
];
