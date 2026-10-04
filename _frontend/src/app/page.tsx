import { ProtectedArea } from "@/features/auth/ProtectedArea";
import { HomeScreen } from "@/features/home/HomeScreen";

export default function Home() {
  return (
    <ProtectedArea>
      <HomeScreen />
    </ProtectedArea>
  );
}
