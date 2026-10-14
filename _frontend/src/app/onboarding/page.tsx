import { ProtectedArea } from "@/features/auth/ProtectedArea";
import { OnboardingScreen } from "@/features/onboarding/OnboardingScreen";

// Só destinos conhecidos: o parâmetro não pode virar redirecionamento arbitrário.
const DESTINOS: Record<string, string> = { ajuda: "/ajuda" };

export default async function OnboardingPage({ searchParams }: PageProps<"/onboarding">) {
  const { voltar } = await searchParams;
  const destinoFinal = typeof voltar === "string" ? DESTINOS[voltar] ?? "/" : "/";
  return (
    <ProtectedArea>
      <OnboardingScreen destinoFinal={destinoFinal} />
    </ProtectedArea>
  );
}
