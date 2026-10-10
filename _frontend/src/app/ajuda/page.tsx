import { ProtectedArea } from "@/features/auth/ProtectedArea";
import { AjudaScreen } from "@/features/help/AjudaScreen";

export default function AjudaPage() {
  return (
    <ProtectedArea>
      <AjudaScreen />
    </ProtectedArea>
  );
}
