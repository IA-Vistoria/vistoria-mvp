import { notFound } from "next/navigation";

import { ProtectedArea } from "@/features/auth/ProtectedArea";
import { PlanoScreen } from "@/features/vistoria/PlanoScreen";

export default async function PlanoPage({ params }: PageProps<"/imovel/[id]/plano">) {
  const { id } = await params;
  const vistoriaId = Number(id);
  if (!Number.isInteger(vistoriaId)) {
    notFound();
  }

  return (
    <ProtectedArea>
      <PlanoScreen vistoriaId={vistoriaId} />
    </ProtectedArea>
  );
}
