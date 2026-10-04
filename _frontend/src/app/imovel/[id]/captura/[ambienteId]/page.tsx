import { notFound } from "next/navigation";

import { ProtectedArea } from "@/features/auth/ProtectedArea";
import { CapturaScreen } from "@/features/vistoria/CapturaScreen";

export default async function CapturaPage({ params }: PageProps<"/imovel/[id]/captura/[ambienteId]">) {
  const { id, ambienteId } = await params;
  const vistoriaId = Number(id);
  const ambienteIdNumero = Number(ambienteId);
  if (!Number.isInteger(vistoriaId) || !Number.isInteger(ambienteIdNumero)) {
    notFound();
  }

  return (
    <ProtectedArea>
      <CapturaScreen vistoriaId={vistoriaId} ambienteId={ambienteIdNumero} />
    </ProtectedArea>
  );
}
