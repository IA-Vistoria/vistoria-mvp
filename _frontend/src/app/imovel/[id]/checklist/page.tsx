import { notFound } from "next/navigation";

import { ProtectedArea } from "@/features/auth/ProtectedArea";
import { ChecklistScreen } from "@/features/vistoria/ChecklistScreen";

export default async function ChecklistPage({ params }: PageProps<"/imovel/[id]/checklist">) {
  const { id } = await params;
  const vistoriaId = Number(id);
  if (!Number.isInteger(vistoriaId)) {
    notFound();
  }

  return (
    <ProtectedArea>
      <ChecklistScreen vistoriaId={vistoriaId} />
    </ProtectedArea>
  );
}
