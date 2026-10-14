import { notFound } from "next/navigation";

import { ProtectedArea } from "@/features/auth/ProtectedArea";
import { lerOrigem, type RetornoComplemento } from "@/features/vistoria/complemento-captura";
import { GerandoScreen } from "@/features/vistoria/GerandoScreen";

export default async function GerandoPage({ params, searchParams }: PageProps<"/imovel/[id]/gerando">) {
  const { id } = await params;
  const vistoriaId = Number(id);
  if (!Number.isInteger(vistoriaId)) {
    notFound();
  }

  // A retomada só vale com origem numérica e retorno do enum; o relatório nunca é destino.
  const { origem, retorno } = await searchParams;
  const origemLida = lerOrigem(typeof origem === "string" ? origem : null);
  const retomada = origemLida && (retorno === "VERIFICACAO" || retorno === "CHECKLIST")
    ? { origem: origemLida, retorno: retorno as RetornoComplemento }
    : null;

  return (
    <ProtectedArea>
      <GerandoScreen vistoriaId={vistoriaId} retomada={retomada} />
    </ProtectedArea>
  );
}
