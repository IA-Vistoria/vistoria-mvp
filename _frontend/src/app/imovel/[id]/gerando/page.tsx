import { notFound } from "next/navigation";

import { ProtectedArea } from "@/features/auth/ProtectedArea";
import { GerandoScreen } from "@/features/vistoria/GerandoScreen";

export default async function GerandoPage({ params }: PageProps<"/imovel/[id]/gerando">) {
  const { id } = await params;
  const vistoriaId = Number(id);
  if (!Number.isInteger(vistoriaId)) {
    notFound();
  }

  return (
    <ProtectedArea>
      <GerandoScreen vistoriaId={vistoriaId} />
    </ProtectedArea>
  );
}
