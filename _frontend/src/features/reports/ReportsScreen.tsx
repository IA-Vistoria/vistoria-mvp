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
import { listarApontamentos } from "@/features/vistoria/apontamentos";
import { EtiquetasGravidade } from "@/features/vistoria/EtiquetasGravidade";
import { contarPorGravidade } from "@/features/vistoria/resumo-gravidade";

const TAMANHO_PAGINA = 20;

function buscarPagina(page: number) {
  return listarMinhasVistorias({ status: "RELATORIO_DISPONIVEL", page, size: TAMANHO_PAGINA });
}

export function ReportsScreen() {
  const router = useRouter();
  const [vistorias, setVistorias] = useState<VistoriaResponse[] | null>(null);
  const [pagina, setPagina] = useState(0);
  const [temMais, setTemMais] = useState(false);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [erro, setErro] = useState("");
  const [erroMais, setErroMais] = useState("");

  useEffect(() => {
    let active = true;
    buscarPagina(0)
      .then((resultado) => {
        if (!active) return;
        setVistorias(resultado.content);
        setTemMais(1 < resultado.totalPaginas);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setErro(reason instanceof ApiError ? reason.problem.detail : "Não foi possível carregar seus relatórios.");
      });
    return () => {
      active = false;
    };
  }, []);

  async function carregarMais() {
    const proxima = pagina + 1;
    setCarregandoMais(true);
    setErroMais("");
    try {
      const resultado = await buscarPagina(proxima);
      // Um relatório formalizado entre uma página e outra desloca a lista; o id evita repetir o cartão.
      setVistorias((atuais) => {
        const exibidas = new Set((atuais ?? []).map((vistoria) => vistoria.id));
        return [...(atuais ?? []), ...resultado.content.filter((vistoria) => !exibidas.has(vistoria.id))];
      });
      setPagina(proxima);
      setTemMais(proxima + 1 < resultado.totalPaginas);
    } catch (reason: unknown) {
      setErroMais(reason instanceof ApiError ? reason.problem.detail : "Não foi possível carregar mais relatórios.");
    } finally {
      setCarregandoMais(false);
    }
  }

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
                <EtiquetasGravidade contagem={contarPorGravidade(listarApontamentos(vistoria))} />
              </div>
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          ))}
          {erroMais ? <div className="form-alert" role="alert">{erroMais}</div> : null}
          {temMais ? (
            <button type="button" className="button button--secondary" onClick={carregarMais} disabled={carregandoMais}>
              {carregandoMais ? "Carregando…" : "Carregar mais"}
            </button>
          ) : null}
        </div>
      )}

      <TabBar active="/relatorios" />
    </main>
  );
}
