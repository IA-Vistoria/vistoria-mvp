import { ProtectedArea } from "@/features/auth/ProtectedArea";
import { OnboardingScreen } from "@/features/onboarding/OnboardingScreen";

export default function OnboardingPage() {
  return (
    <ProtectedArea>
      <OnboardingScreen />
    </ProtectedArea>
  );
}
