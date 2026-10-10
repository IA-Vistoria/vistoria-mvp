"use client";

import { useRouter } from "next/navigation";
import { Bell, FileText, HelpCircle, LogOut, ShieldCheck } from "lucide-react";

import { TabBar } from "@/components/nav/TabBar";
import { getSession, removeSession } from "@/lib/auth";

const ROWS = [
  { t: "Meus imóveis", d: "Consulte suas vistorias pela página inicial", icon: FileText },
  { t: "Lembretes", d: "Notificações e calendário da vistoria", icon: Bell },
  { t: "Prazo de garantia", d: "Informações sobre prazos de garantia", icon: ShieldCheck },
  { t: "Ajuda", d: "Central de ajuda e suporte", icon: HelpCircle },
];

export function ProfileScreen() {
  const router = useRouter();
  const session = getSession();
  const initial = session?.nome?.trim().charAt(0).toUpperCase() ?? "?";

  function logout() {
    removeSession();
    router.replace("/login");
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
            <strong>{session?.nome ?? ""}</strong>
            <span>Conta cliente</span>
          </div>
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

      <TabBar active="/perfil" />
    </main>
  );
}
