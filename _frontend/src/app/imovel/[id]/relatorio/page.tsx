import { notFound } from "next/navigation";

import { ProtectedArea } from "@/features/auth/ProtectedArea";
import { RelatorioScreen } from "@/features/vistoria/RelatorioScreen";

export default async function RelatorioPage({ params }: PageProps<"/imovel/[id]/relatorio">) {
  const { id } = await params;
  const vistoriaId = Number(id);
  if (!Number.isInteger(vistoriaId)) {
    notFound();
  }

  return (
    <ProtectedArea>
      <RelatorioScreen vistoriaId={vistoriaId} />
    </ProtectedArea>
  );
}
