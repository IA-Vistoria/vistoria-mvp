"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";

import { ApiError } from "@/lib/api";
import { buildRoomPlan } from "./room-plan";
import { TIPO_IMOVEL_LABEL, type AmbienteRoteiro, type TipoImovel } from "./types";
import { criarVistoria } from "./vistoria-service";

const TIPOS_IMOVEL: TipoImovel[] = ["APARTAMENTO", "CASA", "COMERCIAL", "OUTRO"];

function roteiroInicial(tipoImovel: TipoImovel): AmbienteRoteiro[] {
  if (tipoImovel === "COMERCIAL" || tipoImovel === "OUTRO") {
    return [{ tipo: "OUTRO", nome: "Ambiente principal" }];
  }
  return buildRoomPlan({
    quartos: 1, banheiros: 1, suite: false,
    areaServico: false, sacada: false, vaga: false,
  });
}

export function ImovelNovoScreen() {
  const router = useRouter();
  const [endereco, setEndereco] = useState("");
  const [tipoImovel, setTipoImovel] = useState<TipoImovel>("APARTAMENTO");
  const [dataVistoria, setDataVistoria] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function criar() {
    if (busy || !endereco.trim()) return;
    setBusy(true);
    setError("");
    try {
      const dataIso = dataVistoria ? new Date(dataVistoria).toISOString() : null;
      const vistoria = await criarVistoria({
        endereco: endereco.trim(),
        tipoImovel,
        ambientes: roteiroInicial(tipoImovel),
        dataVistoria: dataIso,
      });
      router.push(`/imovel/${vistoria.id}/plano`);
    } catch (reason: unknown) {
      setError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível criar a vistoria. Tente novamente.");
      setBusy(false);
    }
  }

  return (
    <main className="screen new-inspection">
      <div className="screen__body new-inspection__sheet">
        <div className="new-inspection__handle" aria-hidden="true" />
        <button className="back-button new-inspection__back" onClick={() => router.back()} aria-label="Voltar">
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <div className="new-inspection__title">
          <span className="new-inspection__avatar" aria-hidden="true" />
          <h1>Nova vistoria</h1>
        </div>
        <p className="new-inspection__subtitle">Identifique o imóvel. Na próxima etapa, monte os ambientes da vistoria.</p>

        <div className="field new-inspection__field">
          <label htmlFor="imovel-endereco">Imóvel</label>
          <input id="imovel-endereco" required value={endereco} onChange={(event) => setEndereco(event.target.value)} placeholder="Apto 1102 · Ed. Vila Nova" />
        </div>

        <div className="field new-inspection__type">
          <label htmlFor="imovel-tipo">Tipo de imóvel</label>
          <select id="imovel-tipo" value={tipoImovel} onChange={(event) => setTipoImovel(event.target.value as TipoImovel)}>
            {TIPOS_IMOVEL.map((tipo) => <option key={tipo} value={tipo}>{TIPO_IMOVEL_LABEL[tipo]}</option>)}
          </select>
        </div>

        <div className="field new-inspection__datetime">
          <label htmlFor="imovel-data-vistoria">Data e hora agendadas para a vistoria (opcional)</label>
          <input
            id="imovel-data-vistoria"
            type="datetime-local"
            value={dataVistoria}
            onChange={(event) => setDataVistoria(event.target.value)}
          />
        </div>
        {error ? <div className="form-alert" role="alert">{error}</div> : null}
      </div>

      <div className="screen__footer new-inspection__footer">
        <button className="button button--primary" disabled={busy || !endereco.trim()} onClick={criar}>
          {busy ? "Criando vistoria…" : "Montar plano da vistoria"}
        </button>
      </div>
    </main>
  );
}
