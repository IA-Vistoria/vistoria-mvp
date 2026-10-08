"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, FileUp, Minus, Plus } from "lucide-react";

import { ApiError } from "@/lib/api";
import { getSession } from "@/lib/auth";
import { buildRoomPlan } from "./room-plan";
import { TIPO_IMOVEL_LABEL, type TipoImovel } from "./types";
import { criarVistoria } from "./vistoria-service";

interface Extras {
  sacada: boolean;
  areaServico: boolean;
  suite: boolean;
  vaga: boolean;
}

const TIPOS_IMOVEL: TipoImovel[] = ["APARTAMENTO", "CASA", "COMERCIAL", "OUTRO"];

export function ImovelNovoScreen() {
  const router = useRouter();
  const cliente = getSession()?.nome;
  const [endereco, setEndereco] = useState("");
  const [tipoImovel, setTipoImovel] = useState<TipoImovel>("APARTAMENTO");
  const [quartos, setQuartos] = useState(2);
  const [banheiros, setBanheiros] = useState(2);
  const [extras, setExtras] = useState<Extras>({ sacada: true, areaServico: true, suite: false, vaga: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function toggleExtra(key: keyof Extras) {
    setExtras((current) => ({ ...current, [key]: !current[key] }));
  }

  async function criar() {
    if (busy || !endereco.trim()) return;
    setBusy(true);
    setError("");
    try {
      const ambientes = buildRoomPlan({
        quartos,
        banheiros,
        suite: extras.suite,
        areaServico: extras.areaServico,
        sacada: extras.sacada,
        vaga: extras.vaga,
      });
      const vistoria = await criarVistoria({ endereco: endereco.trim(), tipoImovel, ambientes });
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
        <p className="new-inspection__subtitle">Só o básico. Os ambientes você ajusta depois.</p>

        <div className="field new-inspection__field">
          <label htmlFor="imovel-endereco">Imóvel</label>
          <input id="imovel-endereco" required value={endereco} onChange={(event) => setEndereco(event.target.value)} placeholder="Apto 1102 · Ed. Vila Nova" />
        </div>

        <div className="new-inspection__readonly">
          <span>Cliente</span>
          <strong>{cliente || "Sua conta"}</strong>
        </div>

        <div className="new-inspection__readonly new-inspection__date">
          <div><span>Data da vistoria</span><strong>Ainda não definida</strong></div>
          <span className="badge badge--construction">Em breve</span>
        </div>

        <div className="field new-inspection__type">
          <label htmlFor="imovel-tipo">Tipo de imóvel</label>
          <select id="imovel-tipo" value={tipoImovel} onChange={(event) => setTipoImovel(event.target.value as TipoImovel)}>
            {TIPOS_IMOVEL.map((tipo) => <option key={tipo} value={tipo}>{TIPO_IMOVEL_LABEL[tipo]}</option>)}
          </select>
        </div>

        <section className="new-inspection__plan" aria-labelledby="new-inspection-plan-title">
          <h2 id="new-inspection-plan-title">Planta</h2>
          <div className="new-inspection__counts">
            <Counter label="Quartos" value={quartos} min={1} max={6} onChange={setQuartos} />
            <Counter label="Banheiros" value={banheiros} min={1} max={4} onChange={setBanheiros} />
          </div>
          <div className="new-inspection__extras">
            <Chip label="Sacada" on={extras.sacada} onToggle={() => toggleExtra("sacada")} />
            <Chip label="Área de serviço" on={extras.areaServico} onToggle={() => toggleExtra("areaServico")} />
            <Chip label="Suíte" on={extras.suite} onToggle={() => toggleExtra("suite")} />
            <Chip label="Vaga de garagem" on={extras.vaga} onToggle={() => toggleExtra("vaga")} />
          </div>
        </section>

        <div className="new-inspection__memorial" aria-disabled="true">
          <span className="new-inspection__memorial-icon"><FileUp size={22} aria-hidden="true" /></span>
          <div>
            <strong>Enviar memorial descritivo</strong>
            <p>A leitura automática do memorial ainda está em construção. Por enquanto, use a planta acima.</p>
          </div>
        </div>
        {error ? <div className="form-alert" role="alert">{error}</div> : null}
      </div>

      <div className="screen__footer new-inspection__footer">
        <button className="button button--primary" disabled={busy || !endereco.trim()} onClick={criar}>
          {busy ? "Criando vistoria…" : "Criar vistoria"}
        </button>
      </div>
    </main>
  );
}

function Counter({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  return (
    <div className="new-inspection__counter">
      <span>{label}</span>
      <div>
        <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={`Diminuir ${label.toLowerCase()}`}>
          <Minus size={16} aria-hidden="true" />
        </button>
        <strong>{value}</strong>
        <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={`Aumentar ${label.toLowerCase()}`}>
          <Plus size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function Chip({ label, on, onToggle }: { label: string; on: boolean; onToggle: () => void }) {
  return <button type="button" className={`chip${on ? " chip--on" : ""}`} onClick={onToggle} aria-pressed={on}>{label}</button>;
}
