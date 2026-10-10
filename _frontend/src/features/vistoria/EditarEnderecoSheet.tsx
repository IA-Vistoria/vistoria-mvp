"use client";

import { useState } from "react";
import { ApiError } from "@/lib/api";

interface EditarEnderecoSheetProps {
  enderecoAtual: string;
  onSalvar: (novoEndereco: string) => Promise<void>;
  onClose: () => void;
}

export function EditarEnderecoSheet({
  enderecoAtual,
  onSalvar,
  onClose,
}: EditarEnderecoSheetProps) {
  const [endereco, setEndereco] = useState(enderecoAtual);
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
      await onSalvar(endereco.trim());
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
              placeholder="Ex: Apto 1102 · Ed. Vila Nova"
              autoFocus
            />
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
