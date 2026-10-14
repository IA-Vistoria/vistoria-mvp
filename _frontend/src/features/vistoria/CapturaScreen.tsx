"use client";

import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import { ArrowLeft, Camera, Check, CircleAlert, LoaderCircle } from "lucide-react";

import { AsyncState } from "@/components/ui/async-state";
import { ConfirmarAcaoSheet } from "./ConfirmarAcaoSheet";
import { ApiError } from "@/lib/api";
import { getSession, primeiroNome } from "@/lib/auth";
import { escolherAchadoGuia } from "./guided-hint";
import { FormatoNaoSuportadoError, prepararFoto } from "./photo-prep";
import { respostaDaFoto } from "./photo-reply";
import { aberturaCaptura, saudacao, textoAnalisesEmAndamento } from "./conversa-textos";
import { useAutoScroll } from "./use-auto-scroll";
import { calcularRoteiro, etapaAtual, instrucaoGuia, proximoAlvo, roteiroCompleto, rotuloBotaoCaptura } from "./roteiro-captura";
import { textoChecklist } from "./room-checklist";
import { RoomChecklistBar } from "./RoomChecklistBar";
import { RoomChecklistSheet } from "./RoomChecklistSheet";
import { destinoPorEstado } from "./jornada-vistoria";
import { cameraNoticeRead, markCameraNoticeRead } from "./camera-permission";
import { CameraPermissionSheet } from "./CameraPermissionSheet";
import { buscarAnalisesAmbiente, buscarEvidenciaUrl, buscarVistoria, dispensarElementos, enviarImagem, reanalisarImagem, removerImagem } from "./vistoria-service";
import type { AmbienteVistoria, CategoriaEvidencia, ImagemAnaliseResponse, ImagemVistoria, VistoriaResponse } from "./types";

interface CapturaScreenProps {
  vistoriaId: number;
  ambienteId: number;
}

type Consulta = "erro" | "demora";

export const POLL_INTERVAL_MS = 2500;
export const POLL_TIMEOUT_MS = 20000;
const POLL_LIMIT_MS = 90000;
const PULO_DETALHES_PREFIXO = "vistoria.captura.pulou-detalhes";

function chavePuloDetalhes(vistoriaId: number, ambienteId: number): string {
  return `${PULO_DETALHES_PREFIXO}:${vistoriaId}:${ambienteId}`;
}

function puloDetalhesPersistido(vistoriaId: number, ambienteId: number): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(chavePuloDetalhes(vistoriaId, ambienteId)) === "1";
  } catch {
    return false;
  }
}

function artigo(nome: string): string {
  return /^(Sala|Cozinha|Su|Área|Sacada|Garagem)/.test(nome) ? `a ${nome.toLowerCase()}` : `o ${nome.toLowerCase()}`;
}

function doAmbiente(nome: string): string {
  return artigo(nome).startsWith("a ") ? `da ${nome.toLowerCase()}` : `do ${nome.toLowerCase()}`;
}

function textoStatus(imagem: ImagemVistoria, analise?: ImagemAnaliseResponse, consulta?: Consulta): string {
  if (consulta === "erro") return "Não foi possível consultar a análise";
  const status = analise?.statusAnalise ?? imagem.statusAnalise;
  if (status === "CONCLUIDA") return "Análise concluída";
  if (status === "FALHOU") return "Análise falhou";
  if (consulta === "demora") return "Análise demorando mais que o esperado";
  return status === "PROCESSANDO" ? "Processando análise" : "Análise pendente";
}

export function CapturaScreen({ vistoriaId, ambienteId }: CapturaScreenProps) {
  const router = useRouter();
  const nome = primeiroNome(getSession());
  const cameraInputRef = useRef<HTMLInputElement>(null);
  // Orientação da câmera: aparece só ao fotografar; recusar não bloqueia galeria nem leitura.
  const [avisoCamera, setAvisoCamera] = useState(false);
  const acionadorCameraRef = useRef<HTMLElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const { containerRef, onScroll, onContentChange, scrollToLatest, hasNewMessages } = useAutoScroll();
  const mountedRef = useRef(false);
  const scopeRef = useRef(`${vistoriaId}:${ambienteId}`);
  // Cada miniatura é baixada no máximo uma vez; a foto enviada daqui usa o próprio arquivo.
  const miniaturasRef = useRef(new Map<number, string>());
  const pendentesRef = useRef(new Set<number>());
  // Análise CONCLUIDA ou FALHOU não muda mais: novos envios não voltam a consultá-la.
  const terminaisRef = useRef(new Set<number>());
  // Retry invalida respostas anteriores antes de o efeito reiniciar o polling.
  const revisoesAnaliseRef = useRef(new Map<number, number>());
  const categoriaProximaFotoRef = useRef<CategoriaEvidencia | null>(null);

  const [vistoria, setVistoria] = useState<VistoriaResponse | null>(null);
  const [ambiente, setAmbiente] = useState<AmbienteVistoria | null>(null);
  const [analises, setAnalises] = useState<Record<number, ImagemAnaliseResponse>>({});
  const [consultas, setConsultas] = useState<Record<number, Consulta>>({});
  const [miniaturas, setMiniaturas] = useState<Record<number, string | null>>({});
  // Prévias das fotos escolhidas que a API ainda não confirmou.
  const [enviando, setEnviando] = useState<(string | null)[]>([]);
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState<{ scope: string; message: string } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState("");
  const [limitesReanalise, setLimitesReanalise] = useState<Record<number, boolean>>({});
  const [confirmacao, setConfirmacao] = useState<{ acao: "remover" | "substituir"; foto: ImagemVistoria; acionador: HTMLElement } | null>(null);
  const [menuAcoesAberto, setMenuAcoesAberto] = useState<number | null>(null);
  const [elementoSelecionado, setElementoSelecionado] = useState<string | null>(null);
  const [checklistAcionador, setChecklistAcionador] = useState<HTMLButtonElement | null>(null);
  const [pulouParaDetalhes, setPulouParaDetalhes] = useState(() => puloDetalhesPersistido(vistoriaId, ambienteId));

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  useEffect(() => {
    scopeRef.current = `${vistoriaId}:${ambienteId}`;
  }, [vistoriaId, ambienteId]);

  // Troca de ambiente zera o estado local durante a renderização (padrão
  // "adjust state when props change"), sem efeito cascata.
  const escopo = `${vistoriaId}:${ambienteId}`;
  const [escopoAnterior, setEscopoAnterior] = useState(escopo);
  if (escopoAnterior !== escopo) {
    setEscopoAnterior(escopo);
    setPulouParaDetalhes(puloDetalhesPersistido(vistoriaId, ambienteId));
    setElementoSelecionado(null);
    setChecklistAcionador(null);
  }

  useEffect(() => {
    let active = true;
    const scope = `${vistoriaId}:${ambienteId}`;
    buscarVistoria(vistoriaId)
      .then((result) => {
        if (!active) return;
        const destino = destinoPorEstado(vistoriaId, result.status, "captura");
        if (destino) {
          router.replace(destino);
          return;
        }
        const found = result.ambientes.find((item) => item.id === ambienteId);
        if (!found) {
          setLoadError({ scope, message: "Este ambiente não pertence a esta vistoria." });
          return;
        }
        setLoadError(null);
        setVistoria(result);
        setAmbiente(found);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setLoadError({ scope, message: reason instanceof ApiError ? reason.problem.detail : "Não foi possível carregar este ambiente." });
      });
    return () => { active = false; };
    // Só a identidade da vistoria/ambiente e o recarregar disparam a leitura; o
    // router é usado apenas para redirecionar e não deve refazer a busca.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vistoriaId, ambienteId, reloadKey]);

  const fotos = vistoria?.imagens.filter((img) => img.ambienteId === ambienteId) ?? [];
  const ids = fotos.map((img) => img.id).join(",");
  const fotosVisaoGeral = fotos.filter((img) => img.categoria === "VISAO_GERAL");
  const fotosDetalhe = fotos.filter((img) => img.categoria === "DETALHE");
  const emAnalise = fotos.filter((foto) => {
    const status = analises[foto.id]?.statusAnalise ?? foto.statusAnalise;
    return consultas[foto.id] !== "erro" && (status === "PENDENTE" || status === "PROCESSANDO");
  }).length;
  const ready = vistoria?.id === vistoriaId && ambiente?.id === ambienteId;

  useEffect(() => {
    if (!ready || !ids) return;
    let active = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const imagemIds = ids.split(",").map(Number);
    const revisoes = new Map(imagemIds.map((id) => [id, revisoesAnaliseRef.current.get(id) ?? 0]));
    const pendente = (id: number) => !terminaisRef.current.has(id)
      && (revisoesAnaliseRef.current.get(id) ?? 0) === revisoes.get(id);
    if (!imagemIds.some(pendente)) return;
    let expired = false;
    let intervalo = POLL_INTERVAL_MS;
    const timeout = setTimeout(() => {
      if (!active) return;
      setConsultas((current) => {
        const next = { ...current };
        imagemIds.filter(pendente).forEach((id) => { next[id] = "demora"; });
        return next;
      });
    }, POLL_TIMEOUT_MS);
    const limit = setTimeout(() => { expired = true; }, POLL_LIMIT_MS);
    timers.push(timeout, limit);
    const consultar = async () => {
      if (!active || !imagemIds.some(pendente)) return;
      try {
        const lote = await buscarAnalisesAmbiente(vistoriaId, ambienteId);
        if (!active) return;
        const resultados = lote.filter((item) => revisoesAnaliseRef.current.get(item.imagemId) === revisoes.get(item.imagemId)
          || (!revisoesAnaliseRef.current.has(item.imagemId) && revisoes.get(item.imagemId) === 0))
          .filter((item) => imagemIds.includes(item.imagemId));
        setAnalises((current) => {
          const next = { ...current };
          resultados.forEach((item) => { next[item.imagemId] = item.analise; });
          return next;
        });
        const concluidos = resultados.filter((item) => item.analise.statusAnalise === "CONCLUIDA"
          || item.analise.statusAnalise === "FALHOU");
        concluidos.forEach((item) => terminaisRef.current.add(item.imagemId));
        if (concluidos.length) setConsultas((current) => {
          const next = { ...current };
          concluidos.forEach((item) => { delete next[item.imagemId]; });
          return next;
        });
        if (!expired && imagemIds.some(pendente)) {
          timers.push(setTimeout(consultar, intervalo));
          intervalo = Math.min(intervalo * 2, 10000);
        } else {
          clearTimeout(timeout);
        }
      } catch {
        clearTimeout(timeout);
        if (active) setConsultas((current) => {
          const next = { ...current };
          imagemIds.filter(pendente).forEach((id) => { next[id] = "erro"; });
          return next;
        });
      }
    };
    void consultar();
    return () => {
      active = false;
      timers.forEach(clearTimeout);
    };
  }, [vistoriaId, ambienteId, ids, ready, retry]);

  useEffect(() => {
    const criadas = miniaturasRef.current;
    const pendentes = pendentesRef.current;
    return () => {
      criadas.forEach((url) => URL.revokeObjectURL?.(url));
      criadas.clear();
      pendentes.clear();
    };
  }, [vistoriaId, ambienteId]);

  useEffect(() => {
    if (!ready || !ids) return;
    const scope = `${vistoriaId}:${ambienteId}`;
    const ativa = () => mountedRef.current && scopeRef.current === scope;
    ids.split(",").map(Number).forEach((id) => {
      if (miniaturasRef.current.has(id) || pendentesRef.current.has(id)) return;
      pendentesRef.current.add(id);
      buscarEvidenciaUrl(vistoriaId, id)
        .then((url) => {
          pendentesRef.current.delete(id);
          if (!ativa()) {
            URL.revokeObjectURL?.(url);
            return;
          }
          miniaturasRef.current.set(id, url);
          setMiniaturas((current) => ({ ...current, [id]: url }));
        })
        .catch(() => {
          pendentesRef.current.delete(id);
          if (ativa()) setMiniaturas((current) => ({ ...current, [id]: null }));
        });
    });
  }, [vistoriaId, ambienteId, ids, ready]);

  useEffect(() => {
    onContentChange();
    // O pin é guardado em ref; somente conteúdo novo aciona este efeito.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analises, consultas, vistoria]);

  async function removerFoto(imagemId: number) {
    try {
      await removerImagem(vistoriaId, imagemId);
      if (!mountedRef.current) return;
      const url = miniaturasRef.current.get(imagemId);
      if (url) URL.revokeObjectURL?.(url);
      miniaturasRef.current.delete(imagemId);
      terminaisRef.current.delete(imagemId);
      setLimitesReanalise((current) => {
        const next = { ...current };
        delete next[imagemId];
        return next;
      });
      setVistoria((atual) => atual && { ...atual, imagens: atual.imagens.filter((img) => img.id !== imagemId) });
    } catch (reason: unknown) {
      if (mountedRef.current) setError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível remover a foto.");
    }
  }

  async function substituirFoto(foto: ImagemVistoria) {
    try {
      await removerImagem(vistoriaId, foto.id);
      if (!mountedRef.current) return;
      const url = miniaturasRef.current.get(foto.id);
      if (url) URL.revokeObjectURL?.(url);
      miniaturasRef.current.delete(foto.id);
      terminaisRef.current.delete(foto.id);
      setLimitesReanalise((current) => {
        const next = { ...current };
        delete next[foto.id];
        return next;
      });
      setVistoria((atual) => atual && { ...atual, imagens: atual.imagens.filter((img) => img.id !== foto.id) });
      categoriaProximaFotoRef.current = foto.categoria;
      abrirCamera();
    } catch (reason: unknown) {
      if (mountedRef.current) setError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível remover a foto.");
    }
  }

  function abrirCamera(acionador?: HTMLElement | null) {
    if (cameraNoticeRead()) {
      cameraInputRef.current?.click();
      return;
    }
    acionadorCameraRef.current = acionador ?? (document.activeElement as HTMLElement | null);
    setAvisoCamera(true);
  }

  function dispensarAvisoCamera() {
    setAvisoCamera(false);
    categoriaProximaFotoRef.current = null;
    requestAnimationFrame(() => acionadorCameraRef.current?.focus());
  }

  function continuarParaCamera() {
    markCameraNoticeRead();
    setAvisoCamera(false);
    cameraInputRef.current?.click();
  }

  async function pedirNovaAnalise(imagemId: number) {
    const revisao = (revisoesAnaliseRef.current.get(imagemId) ?? 0) + 1;
    revisoesAnaliseRef.current.set(imagemId, revisao);
    try {
      const pendente = await reanalisarImagem(vistoriaId, imagemId);
      if (!mountedRef.current || revisoesAnaliseRef.current.get(imagemId) !== revisao) return;
      terminaisRef.current.delete(imagemId);
      setAnalises((current) => ({ ...current, [imagemId]: pendente }));
      setRetry((current) => current + 1);
    } catch (reason: unknown) {
      if (mountedRef.current && revisoesAnaliseRef.current.get(imagemId) === revisao) {
        if (reason instanceof ApiError && reason.problem.type === "urn:vistoria:problem:analysis-retry-limit") {
          setLimitesReanalise((current) => ({ ...current, [imagemId]: true }));
        }
        setError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível pedir nova análise.");
      }
    }
  }

  function manterUltimaOrientacaoVisivel() {
    onContentChange();
  }

  type AcaoFoto = "remover" | "substituir" | "reanalisar" | "reconsultar";

  function rotuloAcaoFoto(acao: AcaoFoto): string {
    if (acao === "remover") return "Remover foto";
    if (acao === "substituir") return "Substituir foto";
    if (acao === "reanalisar") return "Tentar analisar de novo";
    return "Tentar consultar novamente";
  }

  function executarAcaoFoto(acao: AcaoFoto, foto: ImagemVistoria, acionador: HTMLElement) {
    if (acao === "remover" || acao === "substituir") {
      setConfirmacao({ acao, foto, acionador });
      return;
    }
    if (acao === "reanalisar") {
      void pedirNovaAnalise(foto.id);
      return;
    }
    setConsultas((current) => {
      const next = { ...current };
      delete next[foto.id];
      return next;
    });
    setRetry((current) => current + 1);
  }

  function classeAcaoFoto(acao: AcaoFoto, foto: ImagemVistoria): string {
    if (acao === "remover") return `button ${limitesReanalise[foto.id] ? "button--primary" : "button--ghost"}`;
    return "button button--secondary";
  }

  function aplicarVistoriaAtualizada(resultado: VistoriaResponse) {
    setVistoria(resultado);
    const ambienteAtualizado = resultado.ambientes.find((item) => item.id === ambienteId);
    if (ambienteAtualizado) setAmbiente(ambienteAtualizado);
  }

  async function dispensarElemento(codigo: string) {
    if (!ambiente || busy) return;
    const scope = scopeRef.current;
    const dispensados = new Set(ambiente.elementosDispensados ?? []);
    dispensados.add(codigo);
    setBusy(true);
    setError("");
    try {
      const resultado = await dispensarElementos(vistoriaId, ambienteId, [...dispensados]);
      if (!mountedRef.current || scopeRef.current !== scope) return;
      aplicarVistoriaAtualizada(resultado);
      setElementoSelecionado((selecionado) => selecionado === codigo ? null : selecionado);
    } catch (reason: unknown) {
      if (mountedRef.current && scopeRef.current === scope) {
        setError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível dispensar este item.");
      }
    } finally {
      if (mountedRef.current && scopeRef.current === scope) setBusy(false);
    }
  }

  async function selecionarElemento(codigo: string) {
    const item = itensRoteiro.find((candidato) => candidato.codigo === codigo);
    if (!item || busy) return;
    if (item.estado !== "dispensado") {
      if (item.estado === "pendente") setElementoSelecionado(codigo);
      return;
    }
    if (!ambiente) return;

    const scope = scopeRef.current;
    const dispensados = (ambiente.elementosDispensados ?? []).filter(
      (elemento) => elemento.trim().toUpperCase() !== codigo,
    );
    setBusy(true);
    setError("");
    try {
      const resultado = await dispensarElementos(vistoriaId, ambienteId, dispensados);
      if (!mountedRef.current || scopeRef.current !== scope) return;
      aplicarVistoriaAtualizada(resultado);
      setElementoSelecionado(codigo);
    } catch (reason: unknown) {
      if (mountedRef.current && scopeRef.current === scope) {
        setError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível voltar a fotografar este item.");
      }
    } finally {
      if (mountedRef.current && scopeRef.current === scope) setBusy(false);
    }
  }

  async function onFilesSelected(files: FileList | null) {
    if (!files?.length || !ambiente || !vistoria) return;
    const scope = scopeRef.current;
    const categoria = categoriaProximaFotoRef.current ?? etapa;
    categoriaProximaFotoRef.current = null;
    let current = vistoria;
    let enviados = 0;
    setBusy(true);
    setError("");
    const selecionadas = Array.from(files);
    const alvoDoUpload = categoria === "DETALHE" && selecionadas.length === 1 ? elementoAlvo : null;
    const previas = selecionadas.map((file) => URL.createObjectURL?.(file) ?? null);
    const confirmadas = new Set<string>();
    setEnviando(previas);
    try {
      for (const [posicao, file] of selecionadas.entries()) {
        const anterior = new Set(current.imagens.map((img) => img.id));
        const fotoPreparada = await prepararFoto(file);
        const result = alvoDoUpload
          ? await enviarImagem(vistoriaId, ambienteId, categoria, fotoPreparada, alvoDoUpload)
          : await enviarImagem(vistoriaId, ambienteId, categoria, fotoPreparada);
        if (!mountedRef.current || scopeRef.current !== scope) return;
        const nova = result.imagens.find((img) => img.ambienteId === ambienteId && img.categoria === categoria && !anterior.has(img.id));
        if (!nova) throw new Error("A API não confirmou a foto enviada.");
        // Antes de setVistoria: com a miniatura já no mapa, o efeito não baixa essa foto do servidor.
        const local = previas[posicao];
        if (local) {
          confirmadas.add(local);
          miniaturasRef.current.set(nova.id, local);
          setMiniaturas((miniaturasAtuais) => ({ ...miniaturasAtuais, [nova.id]: local }));
        }
        setEnviando(previas.slice(posicao + 1));
        current = result;
        enviados += 1;
        aplicarVistoriaAtualizada(result);
      }
    } catch (reason: unknown) {
      if (mountedRef.current && scopeRef.current === scope) {
        // Timeout ou queda de rede: a foto pode ter chegado. Nada é reenviado
        // sozinho; a lista é atualizada com o que o servidor confirma.
        const incerto = (reason instanceof ApiError && reason.problem.type === "urn:vistoria:problem:timeout")
          || reason instanceof TypeError;
        const detalhe = incerto
          ? "Não deu para confirmar se a foto chegou. Atualizamos a lista com o que o servidor recebeu; confira antes de enviar de novo."
          : reason instanceof ApiError ? reason.problem.detail
            : reason instanceof FormatoNaoSuportadoError ? reason.message
              : "Não foi possível confirmar o envio. Tente novamente.";
        setError(enviados ? `${enviados} foto(s) confirmada(s). ${detalhe}` : detalhe);
        if (incerto) {
          buscarVistoria(vistoriaId)
            .then((atualizada) => {
              if (mountedRef.current && scopeRef.current === scope) aplicarVistoriaAtualizada(atualizada);
            })
            .catch(() => {
              // Se nem a releitura responder, a mensagem já orienta a conferir antes de reenviar.
            });
        }
      }
    } finally {
      categoriaProximaFotoRef.current = null;
      previas.forEach((url) => { if (url && !confirmadas.has(url)) URL.revokeObjectURL?.(url); });
      if (mountedRef.current) setEnviando([]);
      if (mountedRef.current && scopeRef.current === scope) setBusy(false);
      if (cameraInputRef.current) cameraInputRef.current.value = "";
      if (galleryInputRef.current) galleryInputRef.current.value = "";
    }
  }

  if (loadError?.scope === `${vistoriaId}:${ambienteId}`) {
    return (
      <main className="screen capture-screen">
        <header className="screen__header capture-screen__header">
          <button
            className="back-button"
            onClick={() => router.push(`/imovel/${vistoriaId}/ambientes`)}
            aria-label="Voltar"
          >
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
          <div className="capture-screen__title">
            <strong>Ambiente</strong>
            <span>Erro de carregamento</span>
          </div>
        </header>
        <AsyncState
          role="alert"
          title="Não foi possível continuar"
          description={loadError.message}
          action={
            <button
              type="button"
              className="button button--primary"
              onClick={() => {
                setLoadError(null);
                setReloadKey((k) => k + 1);
              }}
            >
              Tentar novamente
            </button>
          }
        />
      </main>
    );
  }
  if (!ready || !vistoria || !ambiente) {
    return <main className="screen"><AsyncState title="Carregando" description="Preparando a captura deste ambiente…" /></main>;
  }

  const pct = vistoria.ambientes.length
    ? Math.round((vistoria.ambientes.filter((a) => vistoria.imagens.some((img) => img.ambienteId === a.id && img.categoria === "VISAO_GERAL")).length / vistoria.ambientes.length) * 100)
    : 0;
  const concluidas = fotosVisaoGeral
    .map((img) => analises[img.id])
    .filter((a): a is ImagemAnaliseResponse => a?.statusAnalise === "CONCLUIDA" && a.qualidade === "SUFICIENTE");
  const fotosDetalheConcluidas = fotosDetalhe.filter(
    (img) => analises[img.id]?.statusAnalise === "CONCLUIDA" && analises[img.id]?.qualidade === "SUFICIENTE"
  );
  const achadoGuia = fotosDetalheConcluidas.length === 0 ? escolherAchadoGuia(concluidas) : null;
  const ultimaVisaoGeral = fotosVisaoGeral.reduce<ImagemVistoria | undefined>(
    (ultima, foto) => !ultima || foto.id > ultima.id ? foto : ultima, undefined);
  const ultimaAnalise = ultimaVisaoGeral ? analises[ultimaVisaoGeral.id] : undefined;
  const refazerVisaoGeral = ultimaAnalise?.statusAnalise === "CONCLUIDA"
    && ultimaAnalise.qualidade === "INSUFICIENTE";
  const etapa = etapaAtual({
    fotosVisaoGeral: fotosVisaoGeral.length,
    fotosDetalhe: fotosDetalhe.length,
    refazerVisaoGeral,
    pulouParaDetalhes,
  });
  const itensRoteiro = calcularRoteiro(
    ambiente.elementosSugeridos,
    ambiente.elementosDispensados,
    fotos,
    analises,
  );
  const elementoAlvo = proximoAlvo(itensRoteiro, elementoSelecionado);
  const checklistCompleto = etapa === "DETALHE" && itensRoteiro.length > 0 && roteiroCompleto(itensRoteiro);
  const podePularParaDetalhes = etapa === "VISAO_GERAL" && !refazerVisaoGeral && concluidas.length > 0;
  const ultimaFoto = fotos.reduce<ImagemVistoria | undefined>((ultima, foto) => !ultima || foto.id > ultima.id ? foto : ultima, undefined);
  const statusUltimaFoto = ultimaFoto ? analises[ultimaFoto.id]?.statusAnalise ?? ultimaFoto.statusAnalise : undefined;
  const aguardandoFoto = statusUltimaFoto === "PENDENTE" || statusUltimaFoto === "PROCESSANDO";
  const instrucao = instrucaoGuia({
    aguardandoFoto,
    etapa,
    fotosVisaoGeral: fotosVisaoGeral.length,
    alvo: elementoAlvo,
    itens: itensRoteiro,
    refazerVisaoGeral,
    temAchadoGuia: Boolean(achadoGuia),
    detalheGenerico: `Agora fotografe os detalhes ${doAmbiente(ambiente.nome)}: ${textoChecklist(ambiente.tipo)}.`,
  });
  const textoBotaoCaptura = rotuloBotaoCaptura({
    aguardandoFoto,
    etapa,
    fotosVisaoGeral: fotosVisaoGeral.length,
    alvo: elementoAlvo,
    refazerVisaoGeral,
    temAchadoGuia: Boolean(achadoGuia),
  });

  return (
    <main className="screen capture-screen">
      <header className="screen__header capture-screen__header">
        <button className="back-button" onClick={() => router.push(`/imovel/${vistoriaId}/ambientes`)} aria-label="Voltar">
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <div className="capture-screen__title">
          <strong>{ambiente.nome}</strong>
          <span>Fotografar · {fotos.length} {fotos.length === 1 ? "foto enviada" : "fotos enviadas"}</span>
        </div>
        <span className="badge badge--info">{pct}%</span>
      </header>

      <RoomChecklistBar
        compact
        itens={itensRoteiro}
        ambienteNome={ambiente.nome}
        elementoAtivo={etapa === "DETALHE" ? elementoAlvo : null}
        onOpenChecklist={setChecklistAcionador}
      />

      <div className="chat-region">
      <div ref={containerRef} onScroll={onScroll} className="chat">
        <div className="chat-bubble chat-bubble--ai">
          {fotosVisaoGeral.length
            ? aberturaCaptura(ambiente.nome, true)
            : saudacao(nome, 0, aberturaCaptura(ambiente.nome, false))}
        </div>
        {fotos.map((foto, index) => {
          const miniatura = miniaturas[foto.id];
          const analise = analises[foto.id];
          const status = analise?.statusAnalise ?? foto.statusAnalise;
          const alerta = status === "FALHOU" || analise?.qualidade === "INSUFICIENTE" || consultas[foto.id] === "erro";
          const acoesFoto: AcaoFoto[] = [];
          if (consultas[foto.id]) acoesFoto.push("reconsultar");
          if (status === "FALHOU" && consultas[foto.id] !== "erro" && !limitesReanalise[foto.id]) acoesFoto.push("reanalisar");
          if (analise?.qualidade === "INSUFICIENTE") acoesFoto.push("substituir");
          // Remover é destrutivo: só vira ação direta quando é o próximo passo
          // recomendado (limite de reanálises atingido); senão fica recolhido.
          const removerDireto = Boolean(limitesReanalise[foto.id]) && acoesFoto.length === 0;
          const acaoDireta: AcaoFoto | null = removerDireto ? "remover" : acoesFoto[0] ?? null;
          const acoesMenu: AcaoFoto[] = [...acoesFoto.slice(1), ...(removerDireto ? [] : ["remover" as const])];
          const painelAcoesId = `acoes-foto-${foto.id}`;
          return (
            <Fragment key={foto.id}>
            <div data-testid={`foto-${foto.id}`} className="capture-photo-entry">
            <div className="chat-bubble chat-bubble--me capture-photo-entry__card">
              <div className="capture-photo-entry__preview">
              {miniatura === undefined ? <span>Carregando imagem…</span>
                : miniatura === null ? <span>Imagem indisponível</span>
                // eslint-disable-next-line @next/next/no-img-element
                : <img src={miniatura} alt={`Foto ${index + 1} ${doAmbiente(ambiente.nome)}`} onLoad={manterUltimaOrientacaoVisivel} />}
              <span data-testid={`selo-${foto.id}`} className="capture-photo-entry__badge" aria-hidden="true">
                {alerta ? <CircleAlert size={16} /> : status === "CONCLUIDA" ? <Check size={16} /> : <LoaderCircle size={16} />}
              </span>
              </div>
              <span>Foto {index + 1} · {foto.categoria === "VISAO_GERAL" ? "Visão geral" : "Detalhe"}</span>
              <span className="sr-only" role="status">{textoStatus(foto, analises[foto.id], consultas[foto.id])}</span>
            </div>
            <div className="capture-photo-entry__actions">
              {acaoDireta ? (
                <button
                  type="button"
                  className={classeAcaoFoto(acaoDireta, foto)}
                  disabled={busy}
                  onClick={(event) => executarAcaoFoto(acaoDireta, foto, event.currentTarget)}
                >
                  {rotuloAcaoFoto(acaoDireta)}
                </button>
              ) : null}
              {acoesMenu.length ? (
                <div className="capture-photo-entry__menu">
                  <button
                    type="button"
                    className="button button--ghost"
                    disabled={busy}
                    aria-expanded={menuAcoesAberto === foto.id}
                    aria-controls={menuAcoesAberto === foto.id ? painelAcoesId : undefined}
                    onKeyDown={(event) => {
                      if (event.key === "Escape" && menuAcoesAberto === foto.id) setMenuAcoesAberto(null);
                    }}
                    onClick={() => setMenuAcoesAberto(menuAcoesAberto === foto.id ? null : foto.id)}
                  >
                    Mais ações
                  </button>
                  {menuAcoesAberto === foto.id ? (
                    <div
                      id={painelAcoesId}
                      role="group"
                      className="capture-photo-entry__menu-panel"
                      aria-label={`Ações da foto ${index + 1}`}
                      onKeyDown={(event) => {
                        if (event.key === "Escape") {
                          setMenuAcoesAberto(null);
                          (event.currentTarget.previousElementSibling as HTMLElement | null)?.focus();
                        }
                      }}
                    >
                      {acoesMenu.map((acao) => (
                        <button
                          key={acao}
                          type="button"
                          className="capture-photo-entry__menu-item"
                          disabled={busy}
                          onClick={(event) => {
                            const gatilho = event.currentTarget
                              .closest(".capture-photo-entry__menu")
                              ?.querySelector<HTMLElement>("button");
                            setMenuAcoesAberto(null);
                            executarAcaoFoto(acao, foto, gatilho ?? event.currentTarget);
                          }}
                        >
                          {rotuloAcaoFoto(acao)}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
            </div>
            {consultas[foto.id] === "erro" || !["CONCLUIDA", "FALHOU"].includes(analise?.statusAnalise ?? foto.statusAnalise) ? null : (
              <div data-testid={`resposta-${foto.id}`} className="chat-bubble chat-bubble--ai">
                {respostaDaFoto(analise?.statusAnalise ?? foto.statusAnalise, analise, foto.id, {
                  alvo: foto.categoria === "DETALHE" ? foto.elementoAlvo : null,
                })}
              </div>
            )}
            </Fragment>
          );
        })}
        {emAnalise > 0 ? <p className="chat-analysis-progress" role="status">{textoAnalisesEmAndamento(emAnalise)}</p> : null}
        {enviando.map((url, posicao) => (
          <div key={`enviando-${posicao}`} className="chat-bubble chat-bubble--me capture-photo-sending">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {url ? <img src={url} alt="Foto sendo enviada" style={{ width: "100%", maxHeight: 160, objectFit: "cover", borderRadius: 10, opacity: 0.7 }} /> : <span>Foto escolhida</span>}
          </div>
        ))}
        {enviando.length ? (
          <div className="chat-bubble chat-bubble--ai">
            {enviando.length === 1 ? "Recebi a foto. Estou enviando…" : `Recebi ${enviando.length} fotos. Estou enviando…`}
          </div>
        ) : null}
        <div className="chat-bubble chat-bubble--ai" aria-live="polite">{instrucao}</div>
        {podePularParaDetalhes ? (
          <button
            type="button"
            className="button button--secondary"
            onClick={() => {
              try {
                window.localStorage.setItem(chavePuloDetalhes(vistoriaId, ambienteId), "1");
              } catch {
                // A captura continua utilizável quando o armazenamento local não estiver disponível.
              }
              setPulouParaDetalhes(true);
            }}
          >
            Pular para os detalhes
          </button>
        ) : null}
      </div>
      {hasNewMessages ? (
        <button type="button" className="chat-region__new" onClick={scrollToLatest}>Novas mensagens ↓</button>
      ) : null}
      </div>

      <div className="screen__footer capture-screen__footer">
        {error ? <div className="form-alert" role="alert">{error}</div> : null}
        {busy ? <p className="capture-screen__busy">Enviando fotos…</p> : (
          <>
            {checklistCompleto ? (
              <button
                className="button button--primary"
                onClick={() => router.push(`/imovel/${vistoriaId}/ambientes`)}
                data-testid="btn-concluir-ambiente"
              >
                Concluir {ambiente.nome} e avançar
              </button>
            ) : (
              <button
                className={`button ${aguardandoFoto ? "button--secondary" : "button--primary"}`}
                onClick={(event) => { categoriaProximaFotoRef.current = null; abrirCamera(event.currentTarget); }}
                data-testid="btn-captura-primario"
              >
                <Camera size={20} aria-hidden="true" />
                {textoBotaoCaptura}
              </button>
            )}
            <button className="capture-screen__gallery" onClick={() => { categoriaProximaFotoRef.current = null; galleryInputRef.current?.click(); }}>
              Escolher da galeria
            </button>
            {checklistCompleto ? (
              <button
                className="button button--secondary"
                onClick={(event) => { categoriaProximaFotoRef.current = null; abrirCamera(event.currentTarget); }}
              >
                Tirar mais fotos de detalhe
              </button>
            ) : fotosDetalhe.length ? (
              <button className="button button--secondary" onClick={() => router.push(`/imovel/${vistoriaId}/ambientes`)}>
                Voltar aos ambientes
              </button>
            ) : null}
          </>
        )}
      </div>

      {avisoCamera ? <CameraPermissionSheet onAllow={continuarParaCamera} onDismiss={dispensarAvisoCamera} /> : null}
      <input ref={cameraInputRef} data-testid="camera-input" type="file" accept="image/*" capture="environment"
        style={{ display: "none" }} onChange={(event) => { void onFilesSelected(event.target.files); }} />
      <input ref={galleryInputRef} data-testid="gallery-input" type="file" accept="image/*" multiple
        style={{ display: "none" }} onChange={(event) => { void onFilesSelected(event.target.files); }} />
      {checklistAcionador ? (
        <RoomChecklistSheet itens={itensRoteiro} ambienteNome={ambiente.nome}
          elementoAtivo={etapa === "DETALHE" ? elementoAlvo : null} mostrarDica={etapa === "DETALHE"}
          returnFocusTo={checklistAcionador} onClose={() => setChecklistAcionador(null)}
          onElementoClick={(codigo) => {
            void selecionarElemento(codigo);
            setChecklistAcionador(null);
          }}
          onDispensarElemento={(codigo) => { void dispensarElemento(codigo); }} />
      ) : null}
      {confirmacao ? (
        <ConfirmarAcaoSheet
          title={confirmacao.acao === "remover" ? "Remover foto?" : "Substituir foto?"}
          description={confirmacao.acao === "remover"
            ? "Esta foto sairá da vistoria. Você poderá tirar outra depois."
            : "Esta foto sairá da vistoria e a câmera será aberta para uma nova captura."}
          confirmLabel={confirmacao.acao === "remover" ? "Remover foto" : "Substituir foto"}
          returnFocusTo={confirmacao.acionador}
          onClose={() => setConfirmacao(null)}
          onConfirm={() => {
            const { acao, foto } = confirmacao;
            setConfirmacao(null);
            if (acao === "remover") void removerFoto(foto.id);
            else void substituirFoto(foto);
          }}
        />
      ) : null}
    </main>
  );
}
