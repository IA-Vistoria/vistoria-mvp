"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { HelpCircle, KeyRound, LogOut, Shield, Trash2 } from "lucide-react";

import { TabBar } from "@/components/nav/TabBar";
import { getSession, removeSession, setSession } from "@/lib/auth";
import { buscarPerfil, atualizarPerfil, type PerfilResponse } from "./profile-service";
import { EditarNomeSheet } from "./EditarNomeSheet";
import { TrocarSenhaSheet } from "./TrocarSenhaSheet";
import { ExcluirContaSheet } from "./ExcluirContaSheet";

export function ProfileScreen() {
  const router = useRouter();
  const [session, setSessionState] = useState(() => getSession());
  const [perfil, setPerfil] = useState<PerfilResponse | null>(null);
  const [editandoNome, setEditandoNome] = useState(false);
  const [trocandoSenha, setTrocandoSenha] = useState(false);
  const [excluindoConta, setExcluindoConta] = useState(false);
  const [avisoSucesso, setAvisoSucesso] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    buscarPerfil()
      .then((dados) => {
        if (ativo) setPerfil(dados);
      })
      .catch(() => {
        // Usa dados da sessão se falhar
      });
    return () => {
      ativo = false;
    };
  }, []);

  const nomeExibido = perfil?.nome ?? session?.nome ?? "";
  const initial = nomeExibido.trim().charAt(0).toUpperCase() || "?";

  function logout() {
    removeSession();
    router.replace("/login");
  }

  async function handleSalvarNome(novoNome: string) {
    const atualizado = await atualizarPerfil({ nome: novoNome });
    setPerfil(atualizado);
    if (session) {
      const novaSessao = { ...session, nome: atualizado.nome };
      setSession(novaSessao);
      setSessionState(novaSessao);
    }
    setEditandoNome(false);
  }

  function handleSucessoTrocarSenha(msg: string) {
    setAvisoSucesso(msg);
    setTrocandoSenha(false);
  }

  function handleSucessoExcluirConta() {
    removeSession();
    router.replace("/login?aviso=conta-excluida");
  }

  return (
    <main className="screen profile-screen">
      <header className="screen__header profile-screen__header">
        <h1>Perfil</h1>
      </header>

      <div className="screen__body screen--canvas profile-screen__body">
        {avisoSucesso ? (
          <div
            role="status"
            className="form-alert"
            style={{
              background: "rgba(34, 197, 94, 0.1)",
              borderColor: "rgba(34, 197, 94, 0.3)",
              color: "#166534",
            }}
          >
            {avisoSucesso}
          </div>
        ) : null}

        <div className="profile-card">
          <span className="profile-card__avatar" aria-hidden="true">{initial}</span>
          <div className="profile-card__identity">
            <strong>{nomeExibido}</strong>
            {perfil?.email ? <span>{perfil.email}</span> : <span>Conta cliente</span>}
            {perfil?.provedorLogin ? (
              <span>
                {perfil.provedorLogin === "GOOGLE" ? "Entra com Google" : "Entra com e-mail e senha"}
              </span>
            ) : null}
          </div>
          <button
            type="button"
            className="button button--ghost"
            style={{ marginLeft: "auto", padding: "6px 12px", fontSize: 13 }}
            onClick={() => setEditandoNome(true)}
          >
            Editar nome
          </button>
        </div>

        <section className="profile-options" aria-label="Opções da conta">
          {perfil?.provedorLogin === "LOCAL" ? (
            <button
              type="button"
              className="profile-option"
              onClick={() => setTrocandoSenha(true)}
              style={{
                width: "100%",
                background: "none",
                border: "none",
                textAlign: "left",
                cursor: "pointer",
                padding: 0,
              }}
            >
              <span className="profile-option__icon" aria-hidden="true"><KeyRound size={18} /></span>
              <div>
                <strong>Trocar senha</strong>
                <span>Altere a senha de acesso a este aplicativo</span>
              </div>
            </button>
          ) : null}

          <Link
            href="/ajuda"
            className="profile-option"
            style={{ textDecoration: "none", color: "inherit", width: "100%", display: "flex" }}
          >
            <span className="profile-option__icon" aria-hidden="true">
              <HelpCircle size={18} />
            </span>
            <div>
              <strong>Ajuda</strong>
              <span>Central de ajuda e suporte</span>
            </div>
          </Link>

          <Link
            href="/privacidade"
            className="profile-option"
            style={{ textDecoration: "none", color: "inherit", width: "100%", display: "flex" }}
          >
            <span className="profile-option__icon" aria-hidden="true">
              <Shield size={18} />
            </span>
            <div>
              <strong>Privacidade</strong>
              <span>Política de privacidade e proteção de dados</span>
            </div>
          </Link>

          <button
            type="button"
            className="profile-option"
            onClick={() => setExcluindoConta(true)}
            style={{
              width: "100%",
              background: "none",
              border: "none",
              textAlign: "left",
              cursor: "pointer",
              padding: 0,
            }}
          >
            <span
              className="profile-option__icon"
              style={{ background: "rgba(220, 38, 38, 0.1)", color: "#dc2626" }}
              aria-hidden="true"
            >
              <Trash2 size={18} />
            </span>
            <div>
              <strong style={{ color: "#dc2626" }}>Excluir conta</strong>
              <span>Apague todos os seus dados e vistorias</span>
            </div>
          </button>
        </section>

        <div className="profile-screen__notice" role="note">
          O Vistoria organiza evidências assistidas por IA. Ele não substitui uma avaliação profissional quando ela for necessária.
        </div>

        <button className="profile-logout" onClick={logout}>
          <LogOut size={17} aria-hidden="true" />
          Sair da conta
        </button>
      </div>

      {editandoNome ? (
        <EditarNomeSheet
          nomeAtual={nomeExibido}
          onSalvar={handleSalvarNome}
          onClose={() => setEditandoNome(false)}
        />
      ) : null}

      {trocandoSenha ? (
        <TrocarSenhaSheet
          onClose={() => setTrocandoSenha(false)}
          onSucesso={handleSucessoTrocarSenha}
        />
      ) : null}

      {excluindoConta ? (
        <ExcluirContaSheet
          isLocal={perfil?.provedorLogin === "LOCAL"}
          onClose={() => setExcluindoConta(false)}
          onSucesso={handleSucessoExcluirConta}
        />
      ) : null}

      <TabBar active="/perfil" />
    </main>
  );
}
