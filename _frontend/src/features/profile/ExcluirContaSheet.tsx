"use client";

import { useState } from "react";
import { ApiError } from "@/lib/api";
import { excluirConta } from "./profile-service";
import { CampoSenha } from "@/components/ui/campo-senha";

interface ExcluirContaSheetProps {
  isLocal: boolean;
  onClose: () => void;
  onSucesso: () => void;
}

function extrairMensagemErro(reason: unknown): string {
  if (reason instanceof ApiError) {
    const prob = reason.problem;
    if (Array.isArray(prob?.errors) && prob.errors.length > 0) {
      const primeiro = prob.errors[0] as { detail?: string };
      if (primeiro?.detail) return primeiro.detail;
    }
    return prob?.detail || prob?.title || "Não foi possível excluir a conta.";
  }
  return "Não foi possível excluir a conta.";
}

export function ExcluirContaSheet({
  isLocal,
  onClose,
  onSucesso,
}: ExcluirContaSheetProps) {
  const [confirmacao, setConfirmacao] = useState("");
  const [senhaAtual, setSenhaAtual] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (confirmacao.trim() !== "EXCLUIR") {
      setError("Digite EXCLUIR para confirmar.");
      return;
    }
    if (isLocal && !senhaAtual.trim()) {
      setError("Senha atual é obrigatória.");
      return;
    }

    setBusy(true);
    setError("");

    try {
      await excluirConta({
        confirmacao: "EXCLUIR",
        senhaAtual: isLocal ? senhaAtual : undefined,
      });
      onSucesso();
    } catch (reason: unknown) {
      setError(extrairMensagemErro(reason));
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="excluir-conta-title"
      className="camera-permission"
    >
      <div onClick={onClose} className="camera-permission__backdrop" />
      <div className="camera-permission__sheet">
        <h2 id="excluir-conta-title" style={{ color: "#dc2626" }}>
          Excluir conta
        </h2>
        <p style={{ marginTop: 8 }}>
          Esta ação é irreversível. Todas as suas vistorias, fotos e relatórios serão excluídos permanentemente.
        </p>
        <p style={{ marginTop: 6, fontWeight: 600 }}>
          Baixe seus relatórios antes de prosseguir.
        </p>

        <form onSubmit={handleSubmit} style={{ marginTop: 16 }}>
          <div className="field">
            <label htmlFor="confirmar-exclusao-input">
              Digite EXCLUIR para confirmar
            </label>
            <input
              id="confirmar-exclusao-input"
              type="text"
              value={confirmacao}
              onChange={(e) => setConfirmacao(e.target.value)}
              placeholder="EXCLUIR"
              autoFocus
            />
          </div>

          {isLocal ? (
            <div className="field" style={{ marginTop: 12 }}>
              <label htmlFor="senha-exclusao-input">Senha atual</label>
              <CampoSenha
                id="senha-exclusao-input"
                value={senhaAtual}
                onChange={(e) => setSenhaAtual(e.target.value)}
                placeholder="Sua senha para confirmar"
              />
            </div>
          ) : null}

          {error ? (
            <div className="form-alert" role="alert" style={{ marginTop: 10 }}>
              {error}
            </div>
          ) : null}

          <div className="camera-permission__actions">
            <button
              type="submit"
              className="button"
              style={{
                background: "#dc2626",
                borderColor: "#dc2626",
                color: "#ffffff",
              }}
              disabled={busy || !confirmacao.trim()}
            >
              {busy ? "Excluindo…" : "Excluir conta permanentemente"}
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
