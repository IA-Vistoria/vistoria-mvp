import { ProtectedArea } from "@/features/auth/ProtectedArea";
import { ReportsScreen } from "@/features/reports/ReportsScreen";

export default function RelatoriosPage() {
  return (
    <ProtectedArea>
      <ReportsScreen />
    </ProtectedArea>
  );
}
