import { ProtectedArea } from "@/features/auth/ProtectedArea";
import { ProfileScreen } from "@/features/profile/ProfileScreen";

export default function PerfilPage() {
  return (
    <ProtectedArea>
      <ProfileScreen />
    </ProtectedArea>
  );
}
