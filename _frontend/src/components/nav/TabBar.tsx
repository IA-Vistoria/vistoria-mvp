"use client";

import Link from "next/link";

const TABS = [
  { href: "/", label: "Início" },
  { href: "/relatorios", label: "Relatórios" },
  { href: "/perfil", label: "Perfil" },
] as const;

interface TabBarProps {
  active: (typeof TABS)[number]["href"];
}

export function TabBar({ active }: TabBarProps) {
  return (
    <nav className="tab-bar" aria-label="Navegação principal">
      {TABS.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          className={`tab-bar__item${tab.href === active ? " tab-bar__item--active" : ""}`}
          aria-current={tab.href === active ? "page" : undefined}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
