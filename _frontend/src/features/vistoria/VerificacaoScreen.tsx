"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";

import { AsyncState } from "@/components/ui/async-state";
import { ApiError } from "@/lib/api";
import { getSession, primeiroNome } from "@/lib/auth";
import { buscarCapacidadesCaptura, buscarEvidenciaUrl, buscarVistoria, revisarLote } from "./vistoria-service";
import type { AchadoIa, Apontamento, AreaMarcada, VistoriaResponse } from "./types";
import { DEFAULT_OPTIONS, OPCAO_NAO_AVALIAR_AGORA, opcoesParaAchado, type GuidedOption } from "./verification-options";
import { listarApontamentos, respostaMaisRecenteDosMembros, respostaRegistrada } from "./apontamentos";
import { useAutoScroll } from "./use-auto-scroll";
import { aberturaVerificacao, trocaDeAmbiente } from "./conversa-textos";
import { EvidenceViewer, type FotoEvidencia } from "./EvidenceViewer";
import { defeitoDoAchado, observacaoDaAnalise, perguntaVerificacao } from "./verification-question";
import { PontoDuvidas } from "./PontoDuvidas";
import { buscarPlaybook, conheceDefeito, opcoesDoPlaybook, resolverEntrada, resolverTexto, type EntradaPlaybook } from "./playbook";
import { apontamentoDaOrigem, respostaDoSnapshot, type PontoComplementavel } from "./complemento-captura";
import { EsclarecerPorFoto } from "./EsclarecerPorFoto";
import { SEVERITY_BADGE_CLASS, SEVERITY_LABEL, severityVariant } from "./severity";

interface VerificacaoScreenProps {
  vistoriaId: number;
  /** Revisão de um apontamento específico (ID estável), aberta pelo checklist. */
  apontamentoId?: string | null;
  /**
   * Retorno depois de um esclarecimento por foto: o representante pode ter mudado na
   * reconsolidação, então o ponto é localizado pela origem. Origem desconhecida = fluxo normal.
   */
  origem?: { imagemId: number; indiceAchado: number } | null;
}

interface PendingApontamento {
  ordemGlobal: number;
  totalGlobal: number;
  apontamento: Apontamento;
  ordemAmbiente: number;
  imagemId: number;
  ambienteNome: string;
  achado: AchadoIa | null;
  totalFotos: number;
}

type ChatMessage =
  | { k: "ai"; text: string; dica?: string }
  | { k: "me"; text: string }
  | { k: "typing" }
  | { k: "divider"; text: string }
  | { k: "photo"; id: string; url: string; localizacao: string | null; areaMarcada: AreaMarcada | null };

const ROTULO_GRAVIDADE: Record<string, string> = { CRITICA: "crítica", ALTA: "alta", MEDIA: "média", BAIXA: "baixa" };

function opcaoSecundaria(option: GuidedOption): boolean {
  return Boolean(option.requiresContext) || option.label === OPCAO_NAO_AVALIAR_AGORA.label;
}

export function VerificacaoScreen({ vistoriaId, apontamentoId = null, origem = null }: VerificacaoScreenProps) {
  const router = useRouter();
  const { containerRef, onScroll, onContentChange, scrollToLatest, hasNewMessages, ancorarNoInicio, soltarAncora } = useAutoScroll();
  // Item novo: mostrar o começo dele (título, pergunta, foto) em vez do fim do conteúdo, que ainda vai crescer.
  const ancorarProximoItemRef = useRef(false);

  const [vistoria, setVistoria] = useState<VistoriaResponse | null>(null);
  const [pendentes, setPendentes] = useState<PendingApontamento[]>([]);
  const [entradaAtual, setEntradaAtual] = useState<EntradaPlaybook | null>(null);
  const [totalApontamentos, setTotalApontamentos] = useState(0);
  const [index, setIndex] = useState(0);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [awaitingContext, setAwaitingContext] = useState<GuidedOption | null>(null);
  const [contexto, setContexto] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [relatorioFinalizado, setRelatorioFinalizado] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [naoEncontrado, setNaoEncontrado] = useState(false);
  const [capacidadeComplemento, setCapacidadeComplemento] = useState(false);
  // Rótulo da opção que abriu o contexto, para devolver o foco ao cancelar.
  const focarOpcaoRef = useRef<string | null>(null);
  // "ready" só depois que os pixels carregam (onLoad); receber a URL não basta.
  const [photoStatus, setPhotoStatus] = useState<"loading" | "ready" | "error">("loading");
  const [fotoAtualId, setFotoAtualId] = useState<string | null>(null);
  const [visualizador, setVisualizador] = useState<HTMLElement | null>(null);
  const tentativasRef = useRef(0);
  // Vários apontamentos podem vir da mesma foto: cada uma é baixada uma vez e liberada ao sair da tela.
  const fotosRef = useRef(new Map<number, string>());
  const montadaRef = useRef(true);

  useEffect(() => {
    const fotos = fotosRef.current;
    montadaRef.current = true;
    return () => {
      montadaRef.current = false;
      fotos.forEach((url) => URL.revokeObjectURL?.(url));
      fotos.clear();
    };
  }, []);

  const carregarUrl = useCallback(async (imagemId: number) => {
    const existente = fotosRef.current.get(imagemId);
    if (existente) return existente;
    const url = await buscarEvidenciaUrl(vistoriaId, imagemId);
    if (!montadaRef.current) {
      URL.revokeObjectURL?.(url);
      throw new Error("tela desmontada");
    }
    fotosRef.current.set(imagemId, url);
    return url;
  }, [vistoriaId]);

  // Bytes que não decodificam invalidam o cache: o retry precisa buscar de novo.
  function descartarFoto(imagemId: number) {
    const url = fotosRef.current.get(imagemId);
    if (url) URL.revokeObjectURL?.(url);
    fotosRef.current.delete(imagemId);
  }

  async function loadPhoto(finding: PendingApontamento, retry = false) {
    setPhotoStatus("loading");
    if (retry) {
      // A foto que falhou sai da conversa; a nova tentativa ocupa o lugar dela.
      setMessages((current) => {
        const ultima = current.map((m) => m.k).lastIndexOf("photo");
        return ultima >= 0 && current[ultima].k === "photo" && current[ultima].id === fotoAtualId
          ? current.filter((_, i) => i !== ultima)
          : current;
      });
    }
    try {
      let url = fotosRef.current.get(finding.imagemId);
      if (!url) {
        url = await buscarEvidenciaUrl(vistoriaId, finding.imagemId);
        if (!montadaRef.current) {
          URL.revokeObjectURL?.(url);
          return;
        }
        fotosRef.current.set(finding.imagemId, url);
      }
      const fotoUrl = url;
      tentativasRef.current += 1;
      const id = `${finding.apontamento.id}-${tentativasRef.current}`;
      setFotoAtualId(id);
      setMessages((current) => [
        ...current,
        {
          k: "photo",
          id,
          url: fotoUrl,
          localizacao: finding.achado?.localizacao ?? null,
          areaMarcada: finding.achado?.areaMarcada ?? null,
        },
      ]);
    } catch {
      setPhotoStatus("error");
    }
  }

  async function loadFinding(finding: PendingApontamento) {
    setAwaitingContext(null);
    setContexto("");
    // Pergunta montada pela aplicação (AD-014), a partir do playbook (defeito × elemento); texto livre do
    // provider só aparece como observação atribuída no bloco do achado. Sem playbook, vale o texto local.
    const playbook = await buscarPlaybook();
    if (!montadaRef.current) return;
    const defeito = conheceDefeito(playbook, finding.apontamento.defeito)
      ? finding.apontamento.defeito
      : defeitoDoAchado(finding.achado) ?? finding.apontamento.defeito;
    const entrada = resolverEntrada(playbook, defeito, finding.apontamento.elemento);
    setEntradaAtual(entrada);
    const contextoTexto = { ambiente: finding.ambienteNome, elemento: finding.apontamento.elemento };
    const fala = entrada
      ? { k: "ai" as const, text: resolverTexto(entrada.pergunta, contextoTexto), dica: resolverTexto(entrada.comoConferir, contextoTexto) }
      : { k: "ai" as const, text: perguntaVerificacao(finding.achado, finding.apontamento.elemento) };
    ancorarProximoItemRef.current = true;
    setMessages((current) => [...current,
      { k: "divider", text: `Item ${finding.ordemGlobal + 1} de ${finding.totalGlobal} · ${finding.ambienteNome}` },
      fala]);
    await loadPhoto(finding);
  }

  // Capacidade desconhecida ou recusada deixa o esclarecimento por foto fechado.
  useEffect(() => {
    let ativo = true;
    Promise.resolve(buscarCapacidadesCaptura(vistoriaId))
      .then((capacidades) => { if (ativo) setCapacidadeComplemento(capacidades?.complementoFotografico === true); })
      .catch(() => { if (ativo) setCapacidadeComplemento(false); });
    return () => { ativo = false; };
  }, [vistoriaId]);

  useEffect(() => {
    let active = true;
    buscarVistoria(vistoriaId)
      .then((result) => {
        if (!active) return;
        if (result.status === "AGUARDANDO_IA") {
          router.replace(`/imovel/${vistoriaId}/gerando`);
          return;
        }

        const ambientesPorId = new Map(result.ambientes.map((ambiente) => [ambiente.id, ambiente.nome]));
        const ordemDoAmbiente = new Map(result.ambientes.map((ambiente) => [ambiente.id, ambiente.ordem]));

        const todosApontamentos = listarApontamentos(result);
        setTotalApontamentos(todosApontamentos.length);
        const respondidos = todosApontamentos.filter((ap) => ap.respondido).length;
        // Revisão por ID abre só aquele apontamento, mesmo já respondido; a origem (retorno de um
        // esclarecimento) faz o mesmo pelo ponto de origem. A nova resposta substitui a anterior.
        const idAlvo = apontamentoId ?? (origem ? apontamentoDaOrigem(todosApontamentos, origem)?.id ?? null : null);
        const flat: PendingApontamento[] = todosApontamentos
          .map((ap, ordemGlobal) => ({ ap, ordemGlobal }))
          .filter(({ ap }) => (idAlvo ? ap.id === idAlvo : !ap.respondido))
          .map(({ ap, ordemGlobal }) => {
            const imgRep = result.analiseIa?.imagens?.find((i) => i.imagemId === ap.representante.imagemId);
            const achadoRep = imgRep?.achados?.find((a) => a.indice === ap.representante.indiceAchado) ?? null;
            const ambId = ap.ambienteId;
            const ordem = ambId != null ? (ordemDoAmbiente.get(ambId) ?? Number.MAX_SAFE_INTEGER) : Number.MAX_SAFE_INTEGER;
            const ambNome = ambId != null ? (ambientesPorId.get(ambId) ?? ap.ambienteNome) : ap.ambienteNome;

            return {
              ordemGlobal,
              totalGlobal: todosApontamentos.length,
              apontamento: ap,
              ordemAmbiente: ordem,
              imagemId: ap.representante.imagemId,
              ambienteNome: ambNome,
              achado: achadoRep,
              totalFotos: ap.fotos ? ap.fotos.length : 1,
            };
          });

        setVistoria(result);
        setPendentes(flat);
        if (apontamentoId && flat.length === 0) {
          setNaoEncontrado(true);
          return;
        }
        if (idAlvo && flat.length > 0) {
          setMessages([{ k: "ai", text: apontamentoId ? "Vamos rever este apontamento." : "Vamos conferir este ponto depois do detalhe." }]);
          loadFinding(flat[0]);
        } else if (flat.length > 0) {
          const nome = primeiroNome(getSession());
          const abertura = aberturaVerificacao(respondidos, todosApontamentos.length);
          setMessages([{ k: "ai", text: nome && respondidos === 0 ? `Oi, ${nome}! ${abertura}` : abertura }]);
          loadFinding(flat[0]);
        }
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setLoadError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível carregar a verificação.");
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vistoriaId, apontamentoId, origem?.imagemId, origem?.indiceAchado, router]);

  function rolarConversaAteOFim() {
    onContentChange();
  }

  useEffect(() => {
    const label = focarOpcaoRef.current;
    if (awaitingContext || !label) return;
    focarOpcaoRef.current = null;
    Array.from(document.querySelectorAll<HTMLButtonElement>(".verification-screen__choices button"))
      .find((botao) => botao.textContent === label)?.focus();
  }, [awaitingContext]);

  // O pin é guardado em ref; somente o histórico aciona o efeito.
  useEffect(() => {
    if (ancorarProximoItemRef.current) {
      ancorarProximoItemRef.current = false;
      const divisores = containerRef.current?.querySelectorAll<HTMLElement>(".verification-chat__divider");
      ancorarNoInicio(divisores?.[divisores.length - 1] ?? null);
      return;
    }
    rolarConversaAteOFim();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages]);

  // Só a fala mais recente da IA é região viva. A chave fixa mantém o mesmo nó
  // no DOM quando surge uma fala nova, então o leitor anuncia a troca de texto
  // sem reler o histórico.
  const indiceUltimaFalaIa = messages.map((message) => message.k).lastIndexOf("ai");

  if (loadError) {
    return (
      <main className="screen">
        <AsyncState role="alert" title="Não foi possível continuar" description={loadError} />
      </main>
    );
  }

  if (!vistoria) {
    return (
      <main className="screen">
        <AsyncState title="Carregando" description="Preparando a verificação guiada…" />
      </main>
    );
  }

  if (naoEncontrado) {
    return (
      <main className="screen">
        <AsyncState role="alert" title="Apontamento não encontrado" description="Este apontamento não foi encontrado nesta vistoria." />
        <div className="screen__footer">
          <button className="button button--primary" onClick={() => router.push(`/imovel/${vistoriaId}/checklist`)}>
            Voltar ao checklist
          </button>
        </div>
      </main>
    );
  }

  const somenteLeitura = vistoria.status === "RELATORIO_DISPONIVEL";

  const atual = pendentes[index];
  const concluido = pendentes.length === 0 || index >= pendentes.length;
  const opcoes = entradaAtual ? opcoesDoPlaybook(entradaAtual) : atual?.achado ? opcoesParaAchado(atual.achado) : DEFAULT_OPTIONS;
  const observacao = observacaoDaAnalise(atual?.achado ?? null);
  const resposta = atual ? respostaRegistrada(vistoria, atual.apontamento) : null;
  // Com comparação nova, a resposta anterior vira histórico: não vale como ciência do resultado atual.
  const comparacaoAtualId = atual?.apontamento.complementoAtualId ?? null;
  const respostaDosMembros = atual && comparacaoAtualId ? respostaMaisRecenteDosMembros(vistoria, atual.apontamento) : null;
  const respostaEhHistorica = Boolean(respostaDosMembros && respostaDosMembros.complementoId !== comparacaoAtualId);
  const snapshotAtual = comparacaoAtualId
    ? vistoria.analiseIa?.complementos?.find((c) => c.complementoId === comparacaoAtualId)
    : undefined;
  const referenciaDoPonto = atual?.apontamento.referenciaComplemento ?? null;
  const pontoDoApontamento: PontoComplementavel | null = atual && referenciaDoPonto
    ? (() => {
      const achadoOrigem = vistoria.analiseIa?.imagens
        .find((img) => img.imagemId === referenciaDoPonto.imagemId)?.achados
        .find((item) => item.indice === referenciaDoPonto.indiceAchado);
      return {
        origem: referenciaDoPonto,
        titulo: atual.apontamento.titulo,
        localizacao: achadoOrigem?.localizacao?.trim() || null,
        area: achadoOrigem?.areaMarcada ?? null,
      };
    })()
    : null;
  const podeEsclarecer = capacidadeComplemento && !somenteLeitura && vistoria.status === "REVISAO_PENDENTE"
    && pontoDoApontamento !== null && atual?.apontamento.ambienteId != null;
  // Cada foto do apontamento consolidado leva a marcação do próprio achado.
  const fotosDoApontamento: FotoEvidencia[] = atual
    ? atual.apontamento.membros
      .filter((membro, i, todos) => todos.findIndex((m) => m.imagemId === membro.imagemId) === i)
      .map((membro) => {
        const achado = vistoria.analiseIa?.imagens
          .find((img) => img.imagemId === membro.imagemId)?.achados
          .find((item) => item.indice === membro.indiceAchado);
        return { imagemId: membro.imagemId, legenda: atual.ambienteNome, areaMarcada: achado?.areaMarcada ?? null };
      })
    : [];

  // O contexto pré-definido vai para a API, mas a bolha mostra só o que a pessoa escolheu ou escreveu.
  function escolherOpcao(option: GuidedOption) {
    if (option.requiresContext) {
      setAwaitingContext(option);
    } else {
      void enviarDecisao(option);
    }
  }

  async function enviarDecisao(opcao: GuidedOption, textoDigitado?: string) {
    if (!atual || busy || photoStatus !== "ready") return;
    setBusy(true);
    setError("");
    const bolha = textoDigitado ? `${opcao.label}: ${textoDigitado}` : opcao.label;
    soltarAncora();
    setMessages((current) => [...current, { k: "me", text: bolha }, { k: "typing" }]);
    try {
      await revisarLote(vistoriaId, {
        membros: atual.apontamento.membros,
        decisao: opcao.decisao,
        contexto: textoDigitado ?? opcao.contexto,
        // Decisão humana explícita sobre a comparação atual; nada vem preselecionado pelo resultado da IA.
        ...(atual.apontamento.complementoAtualId ? { complementoId: atual.apontamento.complementoAtualId } : {}),
      });
      setMessages((current) => current.filter((m) => m.k !== "typing"));
      const proximo = index + 1;
      setIndex(proximo);
      if (proximo >= pendentes.length) {
        router.push(`/imovel/${vistoriaId}/checklist`);
      } else {
        const proximoAmbiente = pendentes[proximo].ambienteNome;
        if (proximoAmbiente !== atual.ambienteNome) {
          const troca = trocaDeAmbiente(atual.ambienteNome, proximoAmbiente);
          setMessages((current) => [...current,
            { k: "divider", text: troca.fechamento },
            { k: "ai", text: troca.proximo }]);
        }
        loadFinding(pendentes[proximo]);
      }
      setBusy(false);
    } catch (reason: unknown) {
      setMessages((current) => current.filter((m) => m.k !== "typing"));
      if (reason instanceof ApiError && reason.problem.type === "urn:vistoria:problem:report-finalized") {
        setRelatorioFinalizado(true);
      }
      setError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível registrar sua resposta.");
      setBusy(false);
    }
  }

  // Cancelar só descarta o rascunho: nada foi enviado e a decisão salva continua.
  function cancelarContexto() {
    focarOpcaoRef.current = awaitingContext?.label ?? null;
    setAwaitingContext(null);
    setContexto("");
  }

  // A manifestação é gravada com upsert em lote: voltar ao item anterior e responder de novo substitui a resposta de todos os membros.
  function desfazerUltimaResposta() {
    const anterior = index - 1;
    if (anterior < 0 || busy) return;
    setError("");
    setIndex(anterior);
    setMessages((current) => [...current, {
      k: "ai",
      text: "Tudo bem, vamos rever o item anterior. A resposta salva continua valendo até você escolher outra.",
    }]);
    loadFinding(pendentes[anterior]);
  }

  return (
    <main className="screen verification-screen">
      <header className="screen__header verification-screen__header">
        <button className="back-button" onClick={() => router.push(`/imovel/${vistoriaId}/checklist`)} aria-label="Voltar">
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <div className="verification-screen__title">
          <h1>
            Verificação guiada{atual ? ` · ${atual.ambienteNome}` : ""}
          </h1>
          <span>
            {concluido ? "Concluída" : `Item ${atual.ordemGlobal + 1} de ${totalApontamentos}`}
          </span>
        </div>
        {!concluido ? <span className="badge badge--info verification-screen__progress">{atual.ordemGlobal + 1}/{totalApontamentos}</span> : null}
      </header>

      {concluido ? (
        <div className="screen__body screen--canvas" style={{ padding: 16, alignItems: "center", justifyContent: "center", textAlign: "center", gap: 10 }}>
          <p style={{ fontSize: 16, fontWeight: 800 }}>Verificação concluída</p>
          <p style={{ fontSize: 13.5, color: "var(--text-secondary)" }}>
            {totalApontamentos === 0 ? "Não havia apontamentos para conferir." : "Todos os apontamentos foram respondidos."}
          </p>
        </div>
      ) : (
        <div className="chat-region">
        <div ref={containerRef} onScroll={onScroll} className="chat verification-chat">
          {messages.map((message, idx) => {
            if (message.k === "typing") {
              return (
                <div key={idx} className="chat-typing">
                  <span />
                  <span />
                  <span />
                </div>
              );
            }
            if (message.k === "photo") {
              const ativa = message.id === fotoAtualId;
              return (
                <FotoApontamento
                  key={message.id}
                  url={message.url}
                  areaMarcada={message.areaMarcada}
                  localizacao={message.localizacao}
                  onCarregada={() => {
                    if (ativa) setPhotoStatus("ready");
                    rolarConversaAteOFim();
                  }}
                  onErro={() => {
                    if (!ativa || !atual) return;
                    descartarFoto(atual.imagemId);
                    setPhotoStatus("error");
                  }}
                />
              );
            }
            if (message.k === "divider") {
              return <div key={idx} className="verification-chat__divider">{message.text}</div>;
            }
            const falaViva = idx === indiceUltimaFalaIa;
            return (
              <div
                key={falaViva ? "fala-viva" : idx}
                className={`chat-bubble chat-bubble--${message.k === "ai" ? "ai" : "me"}`}
                aria-live={falaViva ? "polite" : undefined}
              >
                {message.k === "ai" && message.dica ? (
                  <>
                    <p>{message.text}</p>
                    <p className="chat-bubble__dica"><strong>Como conferir:</strong> {message.dica}</p>
                  </>
                ) : message.text}
              </div>
            );
          })}

          {photoStatus === "loading" ? <p role="status">Carregando foto do apontamento…</p> : null}
          {photoStatus === "error" ? (
            <div className="form-alert" role="alert">
              <p>Não foi possível carregar a foto deste apontamento. Confira a imagem antes de decidir.</p>
              <button type="button" className="button button--secondary" onClick={() => atual && loadPhoto(atual, true)}>
                Tentar novamente
              </button>
            </div>
          ) : null}

          {atual ? (
            <div className="verification-finding" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                {atual.apontamento.gravidade ? (
                  <span className={SEVERITY_BADGE_CLASS[severityVariant(atual.apontamento.gravidade)]} style={{ alignSelf: "flex-start" }}>
                    {SEVERITY_LABEL[severityVariant(atual.apontamento.gravidade)]} · gravidade {ROTULO_GRAVIDADE[atual.apontamento.gravidade] ?? atual.apontamento.gravidade.toLowerCase()}
                  </span>
                ) : null}
                {atual.totalFotos > 1 ? (
                  <span className="badge badge--neutral">
                    Visto em {atual.totalFotos} fotos
                  </span>
                ) : null}
              </div>
              {respostaEhHistorica && respostaDosMembros ? (
                <p className="verification-finding__resposta"><strong>Resposta anterior</strong> <span>{respostaDosMembros.texto}</span></p>
              ) : resposta ? (
                <p className="verification-finding__resposta">Resposta registrada: {resposta}</p>
              ) : null}
              {snapshotAtual ? (
                <p className="verification-finding__comparacao"><strong>Resultado do detalhe</strong> <span>{respostaDoSnapshot(snapshotAtual)}</span></p>
              ) : null}
              {observacao ? (
                <figure className="verification-finding__observacao">
                  <figcaption>{observacao.rotulo}</figcaption>
                  <blockquote>{observacao.texto}</blockquote>
                </figure>
              ) : null}
              {podeEsclarecer && pontoDoApontamento && atual?.apontamento.ambienteId != null ? (
                <EsclarecerPorFoto
                  vistoriaId={vistoriaId}
                  versao={vistoria.version}
                  ambienteId={atual.apontamento.ambienteId}
                  ponto={pontoDoApontamento}
                  retorno="VERIFICACAO"
                  desabilitado={busy}
                />
              ) : null}
              <button
                type="button"
                className="button button--secondary verification-finding__ver-fotos"
                onClick={(event) => setVisualizador(event.currentTarget)}
              >
                {fotosDoApontamento.length > 1 ? `Ver as ${fotosDoApontamento.length} fotos` : "Ver foto inteira"}
              </button>
              {atual.achado?.impacto || atual.achado?.recomendacao || entradaAtual ? (
                <details>
                  <summary>Por que isso importa</summary>
                  {entradaAtual ? <p>{entradaAtual.porQueImporta}</p> : null}
                  {atual.achado?.impacto ? <p>{atual.achado.impacto}</p> : null}
                  {atual.achado?.recomendacao ? <p>Recomendação: {atual.achado.recomendacao}</p> : null}
                </details>
              ) : null}
              {entradaAtual ? (
                <PontoDuvidas
                  key={atual.apontamento.id}
                  entrada={entradaAtual}
                  gravidade={atual.apontamento.gravidade}
                  confianca={atual.apontamento.confianca}
                  ambiente={atual.ambienteNome}
                  elemento={atual.apontamento.elemento}
                />
              ) : null}
            </div>
          ) : null}

        </div>
        {hasNewMessages ? (
          <button type="button" className="chat-region__new" onClick={scrollToLatest}>Novas mensagens ↓</button>
        ) : null}
        </div>
      )}

      {visualizador && fotosDoApontamento.length ? (
        <EvidenceViewer
          fotos={fotosDoApontamento}
          carregarUrl={carregarUrl}
          onFalhaImagem={descartarFoto}
          returnFocusTo={visualizador}
          onClose={() => setVisualizador(null)}
        />
      ) : null}

      <div className="screen__footer verification-screen__footer">
        {error ? <div className="form-alert" role="alert">{error}</div> : null}
        {somenteLeitura && !concluido ? (
          <p className="verification-screen__readonly" role="note">
            O relatório já foi formalizado. As respostas não podem mais ser alteradas.
          </p>
        ) : null}
        {!concluido && !relatorioFinalizado && !somenteLeitura && !busy && !awaitingContext ? (
          <div className="verification-screen__choices">
            {/* Respostas diretas em destaque; as que pedem texto ou adiam a conferência ficam numa faixa discreta. */}
            <div className="verification-screen__respostas">
              {opcoes.filter((option) => !opcaoSecundaria(option)).map((option) => (
                <button key={option.label} type="button" className="chip chip--resposta" disabled={photoStatus !== "ready"}
                  onClick={() => escolherOpcao(option)}>
                  {option.label}
                </button>
              ))}
            </div>
            <div className="verification-screen__outras">
              {opcoes.filter(opcaoSecundaria).map((option) => (
                <button key={option.label} type="button" className="chip chip--secundaria" disabled={photoStatus !== "ready"}
                  onClick={() => escolherOpcao(option)}>
                  {option.label}
                </button>
              ))}
              {index > 0 ? <button type="button" className="chip chip--secundaria" onClick={desfazerUltimaResposta}>Rever última resposta</button> : null}
            </div>
          </div>
        ) : null}
        {awaitingContext ? (
          <div className="verification-screen__context">
            <label htmlFor="verificacao-contexto">Sua observação</label>
            <textarea id="verificacao-contexto" value={contexto} onChange={(event) => setContexto(event.target.value)}
              maxLength={1000} rows={3} placeholder="O que você quer acrescentar?" />
            <button className="button button--primary" disabled={!contexto.trim() || busy || photoStatus !== "ready"}
              onClick={() => { void enviarDecisao(awaitingContext, contexto.trim()); }}>Enviar</button>
            <button type="button" className="button button--secondary" onClick={cancelarContexto}>Cancelar</button>
          </div>
        ) : null}
        {relatorioFinalizado || (somenteLeitura && !concluido) ? (
          <button className="button button--primary" onClick={() => router.push(`/imovel/${vistoriaId}/relatorio`)}>
            Ver relatório
          </button>
        ) : concluido ? (
          <button className="button button--primary" onClick={() => router.push(`/imovel/${vistoriaId}/checklist`)}>
            Voltar ao checklist
          </button>
        ) : null}
      </div>
    </main>
  );
}

interface FotoApontamentoProps {
  url: string;
  areaMarcada: AreaMarcada | null;
  localizacao: string | null;
  onCarregada: () => void;
  onErro: () => void;
}

// Até a foto carregar, a área reservada evita que ela empurre as opções para fora da tela.
function FotoApontamento({ url, areaMarcada: area, localizacao, onCarregada, onErro }: FotoApontamentoProps) {
  const [carregada, setCarregada] = useState(false);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
      <div style={{ position: "relative", display: "inline-block", maxWidth: "100%", minHeight: carregada ? undefined : 200 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt="Foto do achado em verificação"
          onLoad={() => {
            setCarregada(true);
            onCarregada();
          }}
          onError={onErro}
          style={{ borderRadius: 13, display: "block", width: "auto", height: "auto", maxWidth: "100%", maxHeight: 340 }}
        />
        {area ? (
          <div
            style={{
              position: "absolute",
              left: `${area.x * 100}%`,
              top: `${area.y * 100}%`,
              width: `${area.largura * 100}%`,
              height: `${area.altura * 100}%`,
              border: "2px dashed #FACC15",
              borderRadius: 4,
              background: "rgba(250, 204, 21, 0.12)",
              boxSizing: "border-box",
              pointerEvents: "none",
            }}
          >
            <span
              style={{
                position: "absolute",
                top: -22,
                left: -2,
                fontSize: 10.5,
                fontWeight: 700,
                color: "#92400E",
                background: "#FEF9C3",
                padding: "2px 6px",
                borderRadius: 999,
                whiteSpace: "nowrap",
              }}
            >
              área aproximada
            </span>
          </div>
        ) : null}
      </div>
      {localizacao ? (
        <p style={{ fontSize: 12, color: "var(--text-secondary)" }}>Localização: {localizacao}</p>
      ) : null}
    </div>
  );
}
