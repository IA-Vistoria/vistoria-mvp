"use client";

import { useState } from "react";
import { ApiError } from "@/lib/api";
import { isoDoHorarioDaVistoria, valorDoCampoDaVistoria } from "@/lib/date-time";
import { AgendaVistoria } from "./AgendaVistoria";

interface EditarEnderecoSheetProps {
  enderecoAtual: string;
  dataVistoriaAtual?: string | null;
  onSalvar: (novoEndereco: string, novaDataVistoria: string | null) => Promise<void>;
  onClose: () => void;
}


export function EditarEnderecoSheet({
  enderecoAtual,
  dataVistoriaAtual,
  onSalvar,
  onClose,
}: EditarEnderecoSheetProps) {
  const [endereco, setEndereco] = useState(enderecoAtual);
  const [dataVistoria, setDataVistoria] = useState(() =>
    valorDoCampoDaVistoria(dataVistoriaAtual),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!endereco.trim()) {
      setError("O endereço é obrigatório.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const dataIso = isoDoHorarioDaVistoria(dataVistoria);
      await onSalvar(endereco.trim(), dataIso);
    } catch (reason: unknown) {
      setError(
        reason instanceof ApiError
          ? reason.problem.detail
          : "Não foi possível alterar o endereço.",
      );
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="editar-endereco-title"
      className="camera-permission"
    >
      <div onClick={onClose} className="camera-permission__backdrop" />
      <div className="camera-permission__sheet">
        <h2 id="editar-endereco-title">Editar endereço</h2>
        <p>Atualize a identificação do imóvel desta vistoria.</p>
        <form onSubmit={handleSubmit} style={{ marginTop: 16 }}>
          <div className="field">
            <label htmlFor="editar-endereco-input">Endereço</label>
            <input
              id="editar-endereco-input"
              type="text"
              required
              value={endereco}
              onChange={(e) => setEndereco(e.target.value)}
              placeholder="Ex.: Rua das Flores, 120, apto 42"
              autoFocus
            />
          </div>
          <div style={{ marginTop: 14 }}>
            <AgendaVistoria idCampo="editar-data-vistoria-input" valor={dataVistoria} onChange={setDataVistoria} />
          </div>
          {error ? (
            <div className="form-alert" role="alert" style={{ marginTop: 10 }}>
              {error}
            </div>
          ) : null}
          <div className="camera-permission__actions">
            <button
              type="submit"
              className="button button--primary"
              disabled={busy || !endereco.trim()}
            >
              {busy ? "Salvando…" : "Salvar"}
            </button>
            <button
              type="button"
              className="button button--ghost"
              onClick={onClose}
              disabled={busy}
            >
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
