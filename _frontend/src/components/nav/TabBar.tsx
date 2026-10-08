"use client";

import Link from "next/link";
import { FileText, House, UserRound } from "lucide-react";

const TABS = [
  { href: "/", label: "Início", icon: House },
  { href: "/relatorios", label: "Relatórios", icon: FileText },
  { href: "/perfil", label: "Perfil", icon: UserRound },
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
          <tab.icon size={18} strokeWidth={tab.href === active ? 2.4 : 2} aria-hidden="true" />
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
