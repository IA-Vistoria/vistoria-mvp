import { ProtectedArea } from "@/features/auth/ProtectedArea";
import { ImovelNovoScreen } from "@/features/vistoria/ImovelNovoScreen";

export default function ImovelNovoPage() {
  return (
    <ProtectedArea>
      <ImovelNovoScreen />
    </ProtectedArea>
  );
}
