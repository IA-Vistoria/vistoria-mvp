export interface OnboardingSlide {
  eyebrow: string;
  title: string;
  body: string;
  foot: string;
  cta: string;
}

// Texto extraído do protótipo (docs/spec/joao/prototipo-fonte-extraida.html).
// O cta do último slide muda de "Criar minha conta" pra "Começar": aqui o
// cadastro já aconteceu antes do onboarding (auth real), diferente do
// protótipo, que não autentica de verdade.
export const ONBOARDING_SLIDES: OnboardingSlide[] = [
  {
    eyebrow: "Como funciona",
    title: "A IA vê o que o olho leigo não reconhece.",
    body: "Você fotografa cada ambiente e eu aponto rachadura, mofo, infiltração e falta de acabamento nas imagens.",
    foot: "Elétrica e hidráulica ficam marcadas para inspeção especializada. Eu digo quando não posso avaliar.",
    cta: "Continuar",
  },
  {
    eyebrow: "No dia da chave",
    title: "Um roteiro cômodo por cômodo, no local.",
    body: "Monto o checklist a partir das suas fotos e conduzo a conferência ponto a ponto enquanto você anda pelo imóvel.",
    foot: "Uma vistoria completa leva cerca de 40 minutos.",
    cta: "Continuar",
  },
  {
    eyebrow: "Depois",
    title: "Sua foto vira documento, não arquivo morto.",
    body: "O relatório sai em PDF com foto, descrição e data, pronto para enviar à construtora antes de você assinar o recebimento.",
    foot: "60% dos compradores só percebem o defeito depois de assinar. Aqui você percebe antes.",
    cta: "Começar",
  },
];
