"use client";

import { useRouter } from "next/navigation";

import { TabBar } from "@/components/nav/TabBar";
import { getSession, removeSession } from "@/lib/auth";

const ROWS = [
  { t: "Meus imóveis", d: "1 vistoria em andamento" },
  { t: "Lembretes", d: "Aviso um dia antes da entrega das chaves" },
  { t: "Prazo de garantia", d: "Acompanhe o que ainda dá para reclamar" },
  { t: "Ajuda", d: "O que é defeito e o que é acabamento normal" },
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
    <main className="screen">
      <header className="screen__header" style={{ borderBottom: "1px solid var(--border)" }}>
        <h1 style={{ fontSize: 16, fontWeight: 800, letterSpacing: "-0.02em" }}>Perfil</h1>
      </header>

      <div className="screen__body screen--canvas" style={{ padding: 16, gap: 12 }}>
        <div className="card" style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <span
            aria-hidden="true"
            style={{
              flex: "0 0 auto",
              width: 48,
              height: 48,
              borderRadius: "50%",
              background: "var(--primary)",
              color: "#fff",
              fontSize: 18,
              fontWeight: 800,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {initial}
          </span>
          <div>
            <div style={{ fontSize: 16, fontWeight: 800, letterSpacing: "-0.02em" }}>
              {session?.nome ?? ""}
            </div>
          </div>
        </div>

        {ROWS.map((row) => (
          <div key={row.t} className="card" style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13.5, fontWeight: 700 }}>{row.t}</div>
              <div style={{ marginTop: 2, fontSize: 12, color: "var(--text-secondary)" }}>{row.d}</div>
            </div>
          </div>
        ))}

        <button
          onClick={logout}
          style={{ textAlign: "center", fontSize: 13, fontWeight: 700, color: "var(--danger-text)", padding: 10, background: "none", border: "none" }}
        >
          Sair da conta
        </button>
      </div>

      <TabBar active="/perfil" />
    </main>
  );
}
