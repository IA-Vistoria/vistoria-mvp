"use client";

import { useRef, useState } from "react";

import { ApiError } from "@/lib/api";
import { FormatoNaoSuportadoError, prepararFoto } from "./photo-prep";
import type { ComplementoFotografico, ReferenciaAchado } from "./types";
import { buscarComplementoPorSolicitacao, enviarComplemento } from "./vistoria-service";

export function novoUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));
}

interface Opcoes {
  vistoriaId: number;
  ambienteId: number;
  /** Versão da vistoria vista pela pessoa no momento do envio. */
  versao: number | null;
  /** A tela ainda está montada e no mesmo escopo? Respostas tardias de outro contexto são descartadas. */
  atual: () => boolean;
  aoConcluir: (complemento: ComplementoFotografico) => void;
  /** 409: o servidor já mudou; a tela deve reler o estado. */
  aoConflito?: () => void;
}

export interface EnvioComplemento {
  enviando: boolean;
  erro: string;
  limparErro: () => void;
  /** Envia um único arquivo vinculado ao ponto; devolve verdadeiro quando o servidor confirmou. */
  enviar: (files: FileList | null, origem: ReferenciaAchado) => Promise<boolean>;
}

/**
 * Envio de uma foto complementar com a mesma garantia em qualquer tela: um arquivo só, UUID da
 * tentativa mantido até a confirmação, reconciliação por GET quando a resposta se perde e
 * reuso de chave apenas para o mesmo ponto e o mesmo arquivo.
 */
export function useEnvioComplemento({ vistoriaId, ambienteId, versao, atual, aoConcluir, aoConflito }: Opcoes): EnvioComplemento {
  const tentativaRef = useRef<{ chave: string; solicitacaoId: string } | null>(null);
  const emCursoRef = useRef(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  async function enviar(files: FileList | null, origem: ReferenciaAchado): Promise<boolean> {
    if (!files?.length) return false;
    if (files.length > 1) {
      setErro("Uma foto por ponto");
      return false;
    }
    if (versao === null || emCursoRef.current) return false;
    const file = files[0];
    const chave = `${origem.imagemId}:${origem.indiceAchado}:${file.name}:${file.size}:${file.lastModified}`;
    if (tentativaRef.current?.chave !== chave) tentativaRef.current = { chave, solicitacaoId: novoUuid() };
    const solicitacaoId = tentativaRef.current.solicitacaoId;
    emCursoRef.current = true;
    setEnviando(true);
    setErro("");
    try {
      const preparada = await prepararFoto(file);
      const criado = await enviarComplemento(vistoriaId, { ambienteId, origem, version: versao, solicitacaoId }, preparada);
      if (!atual()) return false;
      tentativaRef.current = null;
      aoConcluir(criado);
      return true;
    } catch (reason: unknown) {
      if (!atual()) return false;
      const incerto = (reason instanceof ApiError && reason.problem.type === "urn:vistoria:problem:timeout")
        || reason instanceof TypeError;
      if (incerto) {
        // A foto pode ter chegado: confere pelo UUID antes de aceitar ou deixar reenviar.
        try {
          const existente = await buscarComplementoPorSolicitacao(vistoriaId, solicitacaoId);
          if (!atual()) return false;
          if (existente) {
            tentativaRef.current = null;
            aoConcluir(existente);
            return true;
          }
        } catch {
          // sem confirmação, a mensagem abaixo orienta a conferir antes de reenviar
        }
        setErro("Não deu para confirmar se a foto chegou. Você pode tentar enviar de novo: a mesma foto não será duplicada.");
        return false;
      }
      if (reason instanceof ApiError) {
        setErro(reason.problem.detail);
        if (reason.problem.status === 409) aoConflito?.();
        return false;
      }
      setErro(reason instanceof FormatoNaoSuportadoError ? reason.message : "Não foi possível enviar o detalhe. Tente novamente.");
      return false;
    } finally {
      emCursoRef.current = false;
      setEnviando(false);
    }
  }

  return { enviando, erro, limparErro: () => setErro(""), enviar };
}
