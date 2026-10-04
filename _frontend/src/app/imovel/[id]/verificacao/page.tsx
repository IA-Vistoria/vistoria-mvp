import { notFound } from "next/navigation";

import { ProtectedArea } from "@/features/auth/ProtectedArea";
import { VerificacaoScreen } from "@/features/vistoria/VerificacaoScreen";

export default async function VerificacaoPage({ params }: PageProps<"/imovel/[id]/verificacao">) {
  const { id } = await params;
  const vistoriaId = Number(id);
  if (!Number.isInteger(vistoriaId)) {
    notFound();
  }

  return (
    <ProtectedArea>
      <VerificacaoScreen vistoriaId={vistoriaId} />
    </ProtectedArea>
  );
}
