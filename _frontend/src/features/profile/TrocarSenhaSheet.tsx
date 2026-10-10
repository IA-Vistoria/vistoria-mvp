"use client";

import { useState } from "react";
import { ApiError } from "@/lib/api";
import { setSession } from "@/lib/auth";
import { trocarSenha } from "./profile-service";

interface TrocarSenhaSheetProps {
  onClose: () => void;
  onSucesso: (mensagem: string) => void;
}

function extrairMensagemErro(reason: unknown): string {
  if (reason instanceof ApiError) {
    const prob = reason.problem;
    if (Array.isArray(prob?.errors) && prob.errors.length > 0) {
      const primeiro = prob.errors[0] as { detail?: string };
      if (primeiro?.detail) return primeiro.detail;
    }
    return prob?.detail || prob?.title || "Não foi possível trocar a senha.";
  }
  return "Não foi possível trocar a senha.";
}

export function TrocarSenhaSheet({ onClose, onSucesso }: TrocarSenhaSheetProps) {
  const [senhaAtual, setSenhaAtual] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [confirmarNovaSenha, setConfirmarNovaSenha] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (novaSenha.length < 8) {
      setError("A nova senha deve ter no mínimo 8 caracteres.");
      return;
    }
    if (novaSenha !== confirmarNovaSenha) {
      setError("A confirmação não coincide com a nova senha.");
      return;
    }

    setBusy(true);
    setError("");

    try {
      const res = await trocarSenha({ senhaAtual, novaSenha });
      setSession({
        token: res.token,
        tipo: res.tipo,
        usuarioId: res.usuarioId,
        nome: res.nome,
        perfil: res.perfil,
      });
      onSucesso("Senha alterada. Outros aparelhos foram desconectados.");
    } catch (reason: unknown) {
      setError(extrairMensagemErro(reason));
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="trocar-senha-title"
      className="camera-permission"
    >
      <div onClick={onClose} className="camera-permission__backdrop" />
      <div className="camera-permission__sheet">
        <h2 id="trocar-senha-title">Trocar senha</h2>
        <p>Defina uma nova senha para acessar sua conta.</p>
        <form onSubmit={handleSubmit} style={{ marginTop: 16 }}>
          <div className="field">
            <label htmlFor="senha-atual-input">Senha atual</label>
            <input
              id="senha-atual-input"
              type="password"
              required
              value={senhaAtual}
              onChange={(e) => setSenhaAtual(e.target.value)}
              placeholder="Digite sua senha atual"
              autoFocus
            />
          </div>

          <div className="field" style={{ marginTop: 12 }}>
            <label htmlFor="nova-senha-input">Nova senha</label>
            <input
              id="nova-senha-input"
              type="password"
              required
              minLength={8}
              value={novaSenha}
              onChange={(e) => setNovaSenha(e.target.value)}
              placeholder="Mínimo de 8 caracteres"
            />
          </div>

          <div className="field" style={{ marginTop: 12 }}>
            <label htmlFor="confirmar-nova-senha-input">Confirmar nova senha</label>
            <input
              id="confirmar-nova-senha-input"
              type="password"
              required
              minLength={8}
              value={confirmarNovaSenha}
              onChange={(e) => setConfirmarNovaSenha(e.target.value)}
              placeholder="Repita a nova senha"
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
              disabled={busy || !senhaAtual || !novaSenha || !confirmarNovaSenha}
            >
              {busy ? "Salvando…" : "Salvar senha"}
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
