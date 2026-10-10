"use client";

import { useState } from "react";
import { ApiError } from "@/lib/api";

interface EditarNomeSheetProps {
  nomeAtual: string;
  onSalvar: (novoNome: string) => Promise<void>;
  onClose: () => void;
}

export function EditarNomeSheet({
  nomeAtual,
  onSalvar,
  onClose,
}: EditarNomeSheetProps) {
  const [nome, setNome] = useState(nomeAtual);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const limpo = nome.trim();
    if (limpo.length < 2 || limpo.length > 150) {
      setError("O nome deve ter entre 2 e 150 caracteres.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await onSalvar(limpo);
    } catch (reason: unknown) {
      setError(
        reason instanceof ApiError
          ? reason.problem.detail
          : "Não foi possível atualizar o nome.",
      );
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="editar-nome-title"
      className="camera-permission"
    >
      <div onClick={onClose} className="camera-permission__backdrop" />
      <div className="camera-permission__sheet">
        <h2 id="editar-nome-title">Editar nome</h2>
        <p>Como você prefere ser chamado no app.</p>
        <form onSubmit={handleSubmit} style={{ marginTop: 16 }}>
          <div className="field">
            <label htmlFor="editar-nome-input">Nome</label>
            <input
              id="editar-nome-input"
              type="text"
              required
              minLength={2}
              maxLength={150}
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Seu nome"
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
              disabled={busy || nome.trim().length < 2}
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
