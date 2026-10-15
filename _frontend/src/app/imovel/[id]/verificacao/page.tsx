import { notFound } from "next/navigation";

import { ProtectedArea } from "@/features/auth/ProtectedArea";
import { lerOrigem } from "@/features/vistoria/complemento-captura";
import { VerificacaoScreen } from "@/features/vistoria/VerificacaoScreen";

export default async function VerificacaoPage({ params, searchParams }: PageProps<"/imovel/[id]/verificacao">) {
  const { id } = await params;
  const { apontamento, origem } = await searchParams;
  const apontamentoId = typeof apontamento === "string" && apontamento ? apontamento : null;
  const vistoriaId = Number(id);
  if (!Number.isInteger(vistoriaId)) {
    notFound();
  }

  return (
    <ProtectedArea>
      <VerificacaoScreen vistoriaId={vistoriaId} apontamentoId={apontamentoId} origem={lerOrigem(typeof origem === "string" ? origem : null)} />
    </ProtectedArea>
  );
}
