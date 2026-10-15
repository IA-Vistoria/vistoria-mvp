"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, House } from "lucide-react";

import { ApiError } from "@/lib/api";
import { isoDoHorarioDaVistoria } from "@/lib/date-time";
import { AgendaVistoria } from "./AgendaVistoria";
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
      const dataIso = isoDoHorarioDaVistoria(dataVistoria);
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
          <span className="new-inspection__avatar" aria-hidden="true"><House size={22} strokeWidth={2.2} /></span>
          <h1>Nova vistoria</h1>
        </div>
        <p className="new-inspection__subtitle">Identifique o imóvel. Na próxima etapa, monte os ambientes da vistoria.</p>

        <div className="field new-inspection__field">
          <label htmlFor="imovel-endereco">Endereço do imóvel</label>
          <input id="imovel-endereco" required autoComplete="street-address" value={endereco} onChange={(event) => setEndereco(event.target.value)} placeholder="Ex.: Rua das Flores, 120, apto 42" />
        </div>

        <div className="field new-inspection__type">
          <label htmlFor="imovel-tipo">Tipo de imóvel</label>
          <select id="imovel-tipo" value={tipoImovel} onChange={(event) => setTipoImovel(event.target.value as TipoImovel)}>
            {TIPOS_IMOVEL.map((tipo) => <option key={tipo} value={tipo}>{TIPO_IMOVEL_LABEL[tipo]}</option>)}
          </select>
        </div>

        <AgendaVistoria idCampo="imovel-data-vistoria" valor={dataVistoria} onChange={setDataVistoria} />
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
