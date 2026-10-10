"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, HelpCircle, LogOut } from "lucide-react";

import { TabBar } from "@/components/nav/TabBar";
import { getSession, removeSession, setSession } from "@/lib/auth";
import { buscarPerfil, atualizarPerfil, type PerfilResponse } from "./profile-service";
import { EditarNomeSheet } from "./EditarNomeSheet";

const ROWS = [
  { t: "Meus imóveis", d: "Consulte suas vistorias pela página inicial", icon: FileText },
  { t: "Ajuda", d: "Central de ajuda e suporte", icon: HelpCircle },
];

export function ProfileScreen() {
  const router = useRouter();
  const [session, setSessionState] = useState(() => getSession());
  const [perfil, setPerfil] = useState<PerfilResponse | null>(null);
  const [editandoNome, setEditandoNome] = useState(false);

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

  return (
    <main className="screen profile-screen">
      <header className="screen__header profile-screen__header">
        <h1>Perfil</h1>
      </header>

      <div className="screen__body screen--canvas profile-screen__body">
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
          {ROWS.map((row) => {
            const Icon = row.icon;
            return (
              <div key={row.t} className="profile-option">
                <span className="profile-option__icon" aria-hidden="true"><Icon size={18} /></span>
                <div>
                  <strong>{row.t}</strong>
                  <span>{row.d}</span>
                </div>
              </div>
            );
          })}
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

      <TabBar active="/perfil" />
    </main>
  );
}
