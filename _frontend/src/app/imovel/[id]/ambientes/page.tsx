import { notFound } from "next/navigation";

import { ProtectedArea } from "@/features/auth/ProtectedArea";
import { AmbientesScreen } from "@/features/vistoria/AmbientesScreen";

export default async function AmbientesPage({ params }: PageProps<"/imovel/[id]/ambientes">) {
  const { id } = await params;
  const vistoriaId = Number(id);
  if (!Number.isInteger(vistoriaId)) {
    notFound();
  }

  return (
    <ProtectedArea>
      <AmbientesScreen vistoriaId={vistoriaId} />
    </ProtectedArea>
  );
}
