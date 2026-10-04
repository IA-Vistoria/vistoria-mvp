"use client";

import { useRouter } from "next/navigation";

import { BrandMark } from "@/components/brand/BrandMark";
import { TabBar } from "@/components/nav/TabBar";
import { getSession } from "@/lib/auth";

const HOWTO = [
  { n: "1", t: "Fotografar", d: "Eu digo o que fotografar em cada ambiente." },
  { n: "2", t: "Detectar", d: "A IA lê as fotos e separa o que merece atenção." },
  { n: "3", t: "Verificar", d: "Conferimos ponto a ponto ainda no imóvel." },
  { n: "4", t: "Formalizar", d: "Relatório em PDF enviado à construtora." },
];

// Mostra sempre o estado "sem imóvel" por enquanto. O estado "com imóvel em
// andamento" (progresso, continuar vistoria) entra junto com /imovel/novo e
// a API de vistorias — ver docs/spec/joao/frontend-mvp.md.
export function HomeScreen() {
  const router = useRouter();
  const session = getSession();

  return (
    <main className="screen">
      <header className="screen__header" style={{ gap: 12 }}>
        <BrandMark size="sm" withName={false} />
        <div>
          <div style={{ fontSize: 15, fontWeight: 700, letterSpacing: "-0.01em" }}>
            Olá, {session?.nome ?? ""}
          </div>
          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>Vistoria</div>
        </div>
      </header>

      <div className="screen__body screen--canvas" style={{ padding: "18px 16px", gap: 14 }}>
        <div className="card--dark">
          <div style={{ position: "relative" }}>
            <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "var(--primary-glow)" }}>
              Comece por aqui
            </p>
            <h1 style={{ marginTop: 10, fontSize: 21, fontWeight: 800, letterSpacing: "-0.025em", lineHeight: 1.2 }}>
              Cadastre o imóvel que você vai receber
            </h1>
            <p style={{ marginTop: 8, fontSize: 13.5, lineHeight: 1.55, color: "var(--dark-text-secondary)" }}>
              Responda três perguntas sobre os ambientes e eu monto o plano de vistoria.
            </p>
            <button
              className="button button--on-dark"
              style={{ marginTop: 16, width: "auto", padding: "13px 18px", fontSize: 14 }}
              onClick={() => router.push("/imovel/novo")}
            >
              Cadastrar imóvel
            </button>
          </div>
        </div>

        <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--text-secondary)", marginTop: 4 }}>
          Como funciona
        </p>
        {HOWTO.map((item) => (
          <div key={item.n} className="card" style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
            <span
              style={{
                flex: "0 0 auto",
                width: 24,
                height: 24,
                borderRadius: 8,
                background: "var(--primary-light)",
                color: "var(--primary)",
                fontSize: 12,
                fontWeight: 800,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {item.n}
            </span>
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 700 }}>{item.t}</div>
              <div style={{ marginTop: 3, fontSize: 12.5, lineHeight: 1.5, color: "var(--text-secondary)" }}>
                {item.d}
              </div>
            </div>
          </div>
        ))}
      </div>

      <TabBar active="/" />
    </main>
  );
}
