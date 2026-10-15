import { notFound } from "next/navigation";

import { ProtectedArea } from "@/features/auth/ProtectedArea";
import { CapturaScreen } from "@/features/vistoria/CapturaScreen";
import { lerParametrosComplemento } from "@/features/vistoria/complemento-captura";

export default async function CapturaPage({ params, searchParams }: PageProps<"/imovel/[id]/captura/[ambienteId]">) {
  const { id, ambienteId } = await params;
  const vistoriaId = Number(id);
  const ambienteIdNumero = Number(ambienteId);
  if (!Number.isInteger(vistoriaId) || !Number.isInteger(ambienteIdNumero)) {
    notFound();
  }

  // A retomada vem da URL, mas só ID no formato e retorno do enum chegam à tela.
  const consulta = await searchParams;
  const parametros = new URLSearchParams();
  for (const chave of ["complemento", "retorno"]) {
    const valor = consulta[chave];
    if (typeof valor === "string") parametros.set(chave, valor);
  }

  return (
    <ProtectedArea>
      <CapturaScreen
        vistoriaId={vistoriaId}
        ambienteId={ambienteIdNumero}
        complementoInicial={lerParametrosComplemento(parametros)}
      />
    </ProtectedArea>
  );
}
