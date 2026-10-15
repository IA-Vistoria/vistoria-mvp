import { useEffect, useState } from "react";

import { apiFetch } from "@/lib/api";
import { EM_ELEMENTO, ROTULOS_ELEMENTO } from "./room-checklist";
import type { DecisaoRevisao } from "./types";
import { OPCAO_NAO_AVALIAR_AGORA, type GuidedOption } from "./verification-options";

/**
 * Playbook de verificação servido pelo backend (`GET /catalogo/verificacao`): pergunta, como conferir, opções e
 * pedido para cada defeito (e, quando faz diferença, para cada elemento). A aplicação — não o modelo — conversa (AD-014).
 * Sem rede ou com resposta malformada o app cai nos textos locais; nunca fica sem pergunta.
 */
export interface OpcaoPlaybook {
  rotulo: string;
  decisao: DecisaoRevisao;
  contexto: string;
}

export interface EntradaPlaybook {
  defeito: string | null;
  elemento: string | null;
  pergunta: string;
  comoConferir: string;
  opcoes: OpcaoPlaybook[];
  pedido: string;
  porQueImporta: string;
}

export interface Playbook {
  versao: string;
  entradas: EntradaPlaybook[];
}

function codigo(valor: string | null | undefined): string | null {
  const limpo = valor?.trim().toUpperCase();
  return limpo ? limpo : null;
}

/** Específica (defeito + elemento) → do defeito → global. `null` só quando não há playbook. */
export function resolverEntrada(
  playbook: Playbook | null,
  defeito: string | null | undefined,
  elemento: string | null | undefined,
): EntradaPlaybook | null {
  if (!playbook) return null;
  const d = codigo(defeito);
  const e = codigo(elemento);
  const achar = (dd: string | null, ee: string | null) =>
    playbook.entradas.find((entrada) => codigo(entrada.defeito) === dd && codigo(entrada.elemento) === ee);
  return (d && e ? achar(d, e) : undefined) ?? (d ? achar(d, null) : undefined) ?? achar(null, null) ?? null;
}

/** O playbook tem entrada própria para este código de defeito (e não só a global)? */
export function conheceDefeito(playbook: Playbook | null, defeito: string | null | undefined): boolean {
  const d = codigo(defeito);
  return Boolean(d && playbook?.entradas.some((e) => codigo(e.defeito) === d));
}

/** Mesmos tokens do backend: `{ambiente}`, `{elemento}` e `{em_elemento}` (" nas paredes" ou vazio). */
export function resolverTexto(
  modelo: string,
  contexto: { ambiente?: string | null; elemento?: string | null },
): string {
  const cod = codigo(contexto.elemento);
  const rotulo = cod && cod !== "OUTRO" && Object.hasOwn(ROTULOS_ELEMENTO, cod) ? ROTULOS_ELEMENTO[cod] : null;
  const ambiente = contexto.ambiente?.trim();
  const texto = modelo
    .replaceAll("{em_elemento}", rotulo && cod && EM_ELEMENTO[cod] ? ` ${EM_ELEMENTO[cod]}` : "")
    .replaceAll("{elemento}", rotulo ?? "o ponto");
  return ambiente
    ? texto.replaceAll("{ambiente}", ambiente)
    : texto.replaceAll(" {ambiente}", "").replaceAll("{ambiente}", "ambiente");
}

/** As 3 do playbook, mais as que o aplicativo sempre oferece (contestar com motivo, outra observação, não avaliar). */
export function opcoesDoPlaybook(entrada: EntradaPlaybook): GuidedOption[] {
  return [
    ...entrada.opcoes.map((o): GuidedOption => ({ decisao: o.decisao, label: o.rotulo, contexto: o.contexto })),
    { decisao: "CONTESTO", label: "Contestar com motivo", requiresContext: true },
    { decisao: "CONTEXTO_ADICIONAL", label: "Outra observação", requiresContext: true },
    OPCAO_NAO_AVALIAR_AGORA,
  ];
}

function valido(valor: unknown): valor is Playbook {
  const pb = valor as Playbook | null;
  return Boolean(
    pb && typeof pb.versao === "string" && Array.isArray(pb.entradas) && pb.entradas.length > 0
    && pb.entradas.every((e) => typeof e?.pergunta === "string" && Array.isArray(e.opcoes) && e.opcoes.length > 0),
  );
}

let emCache: Promise<Playbook | null> | null = null;

/** Uma requisição para todas as telas; falha vira `null` e a próxima chamada tenta de novo. */
export function buscarPlaybook(): Promise<Playbook | null> {
  if (!emCache) {
    emCache = apiFetch<unknown>("/catalogo/verificacao")
      .then((resposta) => {
        if (valido(resposta)) return resposta;
        emCache = null;
        return null;
      })
      .catch(() => {
        emCache = null;
        return null;
      });
  }
  return emCache;
}

export function limparCachePlaybook(): void {
  emCache = null;
}

export function usePlaybook(): Playbook | null {
  const [playbook, setPlaybook] = useState<Playbook | null>(null);
  useEffect(() => {
    let ativo = true;
    void buscarPlaybook().then((pb) => { if (ativo) setPlaybook(pb); });
    return () => { ativo = false; };
  }, []);
  return playbook;
}
