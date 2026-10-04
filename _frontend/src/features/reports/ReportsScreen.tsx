"use client";

import { TabBar } from "@/components/nav/TabBar";

// Lista vazia por enquanto: não existe API de relatórios ainda (depende do
// fluxo /imovel/novo → .../relatorio, ver docs/spec/joao/frontend-mvp.md).
export function ReportsScreen() {
  return (
    <main className="screen">
      <header className="screen__header" style={{ borderBottom: "1px solid var(--border)" }}>
        <h1 style={{ fontSize: 16, fontWeight: 800, letterSpacing: "-0.02em" }}>Relatórios</h1>
      </header>

      <div className="screen__body screen--canvas" style={{ padding: 16, gap: 10, alignItems: "center", justifyContent: "center", textAlign: "center" }}>
        <p style={{ fontSize: 14, fontWeight: 700 }}>Nenhum relatório ainda</p>
        <p style={{ fontSize: 13, lineHeight: 1.55, color: "var(--text-secondary)", maxWidth: 280 }}>
          Quando você concluir uma vistoria e enviar o relatório à construtora, ele aparece aqui.
        </p>
      </div>

      <TabBar active="/relatorios" />
    </main>
  );
}
