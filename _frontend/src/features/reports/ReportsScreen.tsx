"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, FileText } from "lucide-react";

import { AsyncState } from "@/components/ui/async-state";
import { TabBar } from "@/components/nav/TabBar";
import { ApiError } from "@/lib/api";
import { formatarDataVistoria } from "@/lib/date-time";
import { listarMinhasVistorias } from "@/features/vistoria/vistoria-service";
import type { VistoriaResponse } from "@/features/vistoria/types";

export function ReportsScreen() {
  const router = useRouter();
  const [vistorias, setVistorias] = useState<VistoriaResponse[] | null>(null);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let active = true;
    listarMinhasVistorias({ size: 20 })
      .then((pagina) => {
        if (active) setVistorias(pagina.content.filter((v) => v.status === "RELATORIO_DISPONIVEL"));
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setErro(reason instanceof ApiError ? reason.problem.detail : "Não foi possível carregar seus relatórios.");
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="screen reports-screen">
      <header className="screen__header reports-screen__header">
        <h1>Relatórios</h1>
      </header>

      {erro ? (
        <AsyncState role="alert" title="Não foi possível carregar" description={erro} />
      ) : !vistorias ? (
        <AsyncState title="Carregando" description="Buscando seus relatórios…" />
      ) : vistorias.length === 0 ? (
        <div className="screen__body screen--canvas reports-empty">
          <FileText size={32} aria-hidden="true" />
          <p>Nenhum relatório ainda</p>
          <p>
            Quando você formalizar um relatório, ele aparece aqui para baixar e compartilhar.
          </p>
        </div>
      ) : (
        <div className="screen__body screen--canvas report-list">
          {vistorias.map((vistoria) => (
            <button
              key={vistoria.id}
              type="button"
              className="card report-list__item"
              onClick={() => router.push(`/imovel/${vistoria.id}/relatorio`)}
            >
              <span className="report-list__icon" aria-hidden="true">
                <FileText size={18} />
              </span>
              <div className="report-list__copy">
                <strong>{vistoria.endereco}</strong>
                <span>
                  {vistoria.dataConclusao
                    ? `Formalizado em ${formatarDataVistoria(vistoria.dataConclusao)}`
                    : "Relatório formalizado"}
                </span>
              </div>
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          ))}
        </div>
      )}

      <TabBar active="/relatorios" />
    </main>
  );
}
