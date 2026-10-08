"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, FileUp, Minus, Plus } from "lucide-react";

import { ApiError } from "@/lib/api";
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
  const [step, setStep] = useState<1 | 2>(1);

  const [endereco, setEndereco] = useState("");
  const [tipoImovel, setTipoImovel] = useState<TipoImovel>("APARTAMENTO");

  const [quartos, setQuartos] = useState(2);
  const [banheiros, setBanheiros] = useState(2);
  const [extras, setExtras] = useState<Extras>({ sacada: true, areaServico: true, suite: false, vaga: false });

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function goBack() {
    if (step === 2) {
      setStep(1);
    } else {
      router.back();
    }
  }

  function toggleExtra(key: keyof Extras) {
    setExtras((current) => ({ ...current, [key]: !current[key] }));
  }

  async function montarPlano() {
    if (busy) return;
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
      setError(
        reason instanceof ApiError
          ? reason.problem.detail
          : "Não foi possível montar o plano. Tente novamente.",
      );
      setBusy(false);
    }
  }

  return (
    <main className="screen new-inspection">
      <header className="screen__header">
        <button className="back-button" onClick={goBack} aria-label="Voltar">
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <span style={{ fontSize: 14, fontWeight: 700 }}>Cadastrar imóvel</span>
        <span style={{ marginLeft: "auto", fontSize: 11, fontWeight: 700, color: "var(--text-secondary)", letterSpacing: "0.06em" }}>
          {step} / 2
        </span>
      </header>

      {step === 1 ? (
        <div className="screen__body" style={{ padding: "20px 20px 12px", gap: 16 }}>
          <h1 style={{ fontSize: 22, fontWeight: 800, letterSpacing: "-0.025em", lineHeight: 1.2 }}>
            Qual imóvel você vai receber?
          </h1>

          <div className="field">
            <label htmlFor="imovel-endereco">Endereço</label>
            <input
              id="imovel-endereco"
              required
              value={endereco}
              onChange={(event) => setEndereco(event.target.value)}
              placeholder="R. das Laranjeiras, 480 — São Paulo"
            />
          </div>

          <div className="field">
            <label htmlFor="imovel-tipo">Tipo de imóvel</label>
            <select
              id="imovel-tipo"
              value={tipoImovel}
              onChange={(event) => setTipoImovel(event.target.value as TipoImovel)}
              style={{ width: "100%", padding: "13px 14px", border: "1px solid var(--border)", borderRadius: "var(--radius-md)", fontSize: 14, background: "var(--surface)" }}
            >
              {TIPOS_IMOVEL.map((tipo) => (
                <option key={tipo} value={tipo}>
                  {TIPO_IMOVEL_LABEL[tipo]}
                </option>
              ))}
            </select>
          </div>
        </div>
      ) : (
        <div className="screen__body" style={{ padding: "20px 20px 12px", gap: 14 }}>
          <h1 style={{ fontSize: 22, fontWeight: 800, letterSpacing: "-0.025em", lineHeight: 1.2 }}>
            Como são os ambientes?
          </h1>
          <p style={{ fontSize: 13.5, lineHeight: 1.55, color: "var(--text-secondary)" }}>
            Envie o memorial descritivo ou a planta, e eu leio os ambientes. Se não tiver em mãos, responda abaixo.
          </p>

          <div
            aria-disabled="true"
            style={{
              border: "1px dashed var(--border-dashed)",
              borderRadius: "var(--radius-xl)",
              padding: 20,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 6,
              background: "var(--canvas)",
              opacity: 0.7,
              position: "relative",
            }}
          >
            <span className="badge badge--construction" style={{ position: "absolute", top: 10, right: 10 }}>
              Em construção
            </span>
            <span
              style={{
                width: 38,
                height: 38,
                borderRadius: "var(--radius-md)",
                background: "var(--primary-light)",
                color: "var(--primary)",
                fontSize: 11,
                fontWeight: 800,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <FileUp size={18} strokeWidth={2.2} aria-hidden="true" />
            </span>
            <span style={{ fontSize: 13.5, fontWeight: 700 }}>Enviar memorial ou planta</span>
            <span style={{ fontSize: 12, color: "var(--text-secondary)", textAlign: "center" }}>
              PDF, DOC ou foto do documento
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "2px 0" }}>
            <span style={{ flex: 1, height: 1, background: "var(--border)" }} />
            <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--text-tertiary)" }}>
              ou responda
            </span>
            <span style={{ flex: 1, height: 1, background: "var(--border)" }} />
          </div>

          <Counter label="Quartos" value={quartos} onInc={() => setQuartos((v) => Math.min(6, v + 1))} onDec={() => setQuartos((v) => Math.max(1, v - 1))} />
          <Counter label="Banheiros" value={banheiros} onInc={() => setBanheiros((v) => Math.min(4, v + 1))} onDec={() => setBanheiros((v) => Math.max(1, v - 1))} />

          <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--text-secondary)", marginTop: 4 }}>
            O imóvel tem
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <Chip label="Sacada" on={extras.sacada} onToggle={() => toggleExtra("sacada")} />
            <Chip label="Área de serviço" on={extras.areaServico} onToggle={() => toggleExtra("areaServico")} />
            <Chip label="Suíte" on={extras.suite} onToggle={() => toggleExtra("suite")} />
            <Chip label="Vaga de garagem" on={extras.vaga} onToggle={() => toggleExtra("vaga")} />
          </div>

          {error ? <div className="form-alert" role="alert">{error}</div> : null}
        </div>
      )}

      <div className="screen__footer">
        {step === 1 ? (
          <button
            className="button button--primary"
            disabled={!endereco.trim()}
            onClick={() => setStep(2)}
          >
            Continuar
          </button>
        ) : (
          <button className="button button--primary" disabled={busy} onClick={montarPlano}>
            {busy ? "Montando..." : "Montar plano de vistoria"}
          </button>
        )}
      </div>
    </main>
  );
}

function Counter({ label, value, onInc, onDec }: { label: string; value: number; onInc: () => void; onDec: () => void }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)", padding: "12px 14px" }}>
      <span style={{ fontSize: 14, fontWeight: 600 }}>{label}</span>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <button
          type="button"
          onClick={onDec}
          aria-label={`Diminuir ${label.toLowerCase()}`}
          style={{ width: 28, height: 28, borderRadius: 8, border: "1px solid var(--border)", background: "var(--surface)", fontSize: 16, color: "var(--text-secondary)" }}
        >
          <Minus size={16} aria-hidden="true" />
        </button>
        <span style={{ fontSize: 15, fontWeight: 800, minWidth: 12, textAlign: "center" }}>{value}</span>
        <button
          type="button"
          onClick={onInc}
          aria-label={`Aumentar ${label.toLowerCase()}`}
          style={{ width: 28, height: 28, borderRadius: 8, border: "1px solid var(--border)", background: "var(--surface)", fontSize: 16, color: "var(--primary)" }}
        >
          <Plus size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function Chip({ label, on, onToggle }: { label: string; on: boolean; onToggle: () => void }) {
  return (
    <button type="button" className={`chip${on ? " chip--on" : ""}`} onClick={onToggle} aria-pressed={on}>
      {label}
    </button>
  );
}
