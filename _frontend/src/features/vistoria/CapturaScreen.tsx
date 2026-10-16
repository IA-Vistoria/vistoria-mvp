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
import {
  buscarAnalisesAmbiente, buscarCapacidadesCaptura, buscarComplemento, buscarEvidenciaUrl,
  buscarVistoria, dispensarComplemento, dispensarElementos, enviarImagem, listarComplementos,
  reanalisarComplemento, reanalisarImagem, removerImagem, submeterVistoria,
} from "./vistoria-service";
import {
  complementosDoPonto, esclarecimentoEmAndamento, formatarOrigem, iniciarComplemento, podeNovoDetalhe,
  pontosComplementaveis, pontosSemRepeticao, respostaDoComplemento, type PontoComplementavel, type RetornoComplemento,
} from "./complemento-captura";
import { ComplementoCaptureSheet } from "./ComplementoCaptureSheet";
import { useEnvioComplemento } from "./use-envio-complemento";
import type { AmbienteVistoria, CategoriaEvidencia, ComplementoFotografico, ImagemAnaliseResponse, ImagemVistoria, VistoriaResponse } from "./types";

interface CapturaScreenProps {
  vistoriaId: number;
  ambienteId: number;
  /** Retomada por URL: consulta este complemento e oferece o retorno à tela de origem. */
  complementoInicial?: { complementoId: string; retorno: RetornoComplemento } | null;
}

const ROTULO_RETORNO: Record<RetornoComplemento, string> = {
  CAPTURA: "Voltar à captura",
  CHECKLIST: "Voltar ao checklist",
  VERIFICACAO: "Voltar à conferência",
};

function destinoRetorno(vistoriaId: number, retorno: RetornoComplemento): string | null {
  if (retorno === "VERIFICACAO") return `/imovel/${vistoriaId}/verificacao`;
  if (retorno === "CHECKLIST") return `/imovel/${vistoriaId}/checklist`;
  return null;
}

function atualizarLista(lista: ComplementoFotografico[], item: ComplementoFotografico): ComplementoFotografico[] {
  const existe = lista.some((atual) => atual.id === item.id);
  return existe ? lista.map((atual) => (atual.id === item.id ? item : atual)) : [...lista, item];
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

export function CapturaScreen({ vistoriaId, ambienteId, complementoInicial = null }: CapturaScreenProps) {
  const router = useRouter();
  const nome = primeiroNome(getSession());
  const cameraInputRef = useRef<HTMLInputElement>(null);
  // Orientação da câmera: aparece só ao fotografar; recusar não bloqueia galeria nem leitura.
  const [avisoCamera, setAvisoCamera] = useState(false);
  const acionadorCameraRef = useRef<HTMLElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const { containerRef, onScroll, onContentChange, scrollToLatest, hasNewMessages, mostrarNovoConteudo, soltarAncora } = useAutoScroll();
  // Respostas já mostradas; `null` até a primeira renderização com conteúdo (abrir a tela não é "resposta nova").
  const respostasVistasRef = useRef<Set<string> | null>(null);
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
  // Esclarecimento por foto: inputs próprios (um arquivo só) e tentativa com UUID mantido até a confirmação.
  const complementoCameraRef = useRef<HTMLInputElement>(null);
  const complementoGalleryRef = useRef<HTMLInputElement>(null);
  const alvoCameraRef = useRef<"roteiro" | "complemento">("roteiro");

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
  const [capacidadeComplemento, setCapacidadeComplemento] = useState(false);
  const [complementos, setComplementos] = useState<ComplementoFotografico[]>([]);
  const [pontoAtivo, setPontoAtivo] = useState<PontoComplementavel | null>(null);
  const [cartoesDispensados, setCartoesDispensados] = useState<Set<number>>(() => new Set());
  const [acaoComplemento, setAcaoComplemento] = useState<string | null>(null);
  const [voltandoParaRevisao, setVoltandoParaRevisao] = useState(false);
  const envio = useEnvioComplemento({
    vistoriaId,
    ambienteId,
    versao: vistoria?.version ?? null,
    atual: () => mountedRef.current && scopeRef.current === `${vistoriaId}:${ambienteId}`,
    aoConcluir: (criado) => concluirEnvioComplemento(criado, scopeRef.current),
    aoConflito: () => { void recarregarEstado(scopeRef.current); },
  });
  const { enviando: enviandoComplemento, erro: erroComplemento } = envio;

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
    setPontoAtivo(null);
    setComplementos([]);
    envio.limparErro();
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

  // O servidor não garante a ordem das imagens; o id cresce com o envio e é o que numera "Foto N".
  const fotos = vistoria?.imagens.filter((img) => img.ambienteId === ambienteId).sort((a, b) => a.id - b.id) ?? [];
  const ids = fotos.map((img) => img.id).join(",");
  // O detalhe de um ponto suspende o roteiro, não o altera: fica fora de etapa, cobertura e contagens.
  const complementoPorFoto = new Map(complementos.map((c) => [c.imagemDetalheId, c]));
  const fotosRoteiro = fotos.filter((img) => !complementoPorFoto.has(img.id));
  const fotosVisaoGeral = fotosRoteiro.filter((img) => img.categoria === "VISAO_GERAL");
  const fotosDetalhe = fotosRoteiro.filter((img) => img.categoria === "DETALHE");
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

  // Capacidade e complementos já registrados; qualquer falha deixa o recurso fechado (nunca vira upload comum).
  useEffect(() => {
    let ativo = true;
    Promise.resolve(buscarCapacidadesCaptura(vistoriaId))
      .then((capacidades) => { if (ativo) setCapacidadeComplemento(capacidades?.complementoFotografico === true); })
      .catch(() => { if (ativo) setCapacidadeComplemento(false); });
    Promise.resolve(listarComplementos(vistoriaId))
      .then((lista) => { if (ativo && Array.isArray(lista)) setComplementos(lista); })
      .catch(() => { /* a lista é opcional: sem ela a captura segue como antes */ });
    return () => { ativo = false; };
  }, [vistoriaId, ambienteId, reloadKey]);

  const retomadaId = complementoInicial?.complementoId;
  useEffect(() => {
    if (!retomadaId) return;
    let ativo = true;
    Promise.resolve(buscarComplemento(vistoriaId, retomadaId))
      .then((retomado) => { if (ativo && retomado) setComplementos((atual) => atualizarLista(atual, retomado)); })
      .catch(() => { /* sem o complemento, a captura abre normalmente */ });
    return () => { ativo = false; };
  }, [vistoriaId, retomadaId]);

  const comparandoDetalhes = esclarecimentoEmAndamento(complementos);
  useEffect(() => {
    if (!comparandoDetalhes) return;
    let ativo = true;
    let intervalo = POLL_INTERVAL_MS;
    let timer: ReturnType<typeof setTimeout>;
    const consultar = async () => {
      try {
        const lista = await listarComplementos(vistoriaId);
        if (!ativo) return;
        if (Array.isArray(lista) && lista.length) {
          setComplementos((atual) => lista.reduce(atualizarLista, atual));
        }
      } catch {
        // próxima rodada tenta de novo
      }
      if (!ativo) return;
      timer = setTimeout(consultar, intervalo);
      intervalo = Math.min(intervalo * 2, 10000);
    };
    timer = setTimeout(consultar, intervalo);
    return () => { ativo = false; clearTimeout(timer); };
  }, [comparandoDetalhes, vistoriaId]);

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
    // Resposta nova longa aparece pelo começo (ver `mostrarNovoConteudo`). Se chegaram várias juntas, vale a mais
    // recente: é a que está mais perto do próximo passo.
    const respostas = Array.from(containerRef.current?.querySelectorAll<HTMLElement>("[data-testid^='resposta-']") ?? []);
    const vistas = respostasVistasRef.current;
    const novas = vistas ? respostas.filter((resposta) => !vistas.has(resposta.dataset.testid ?? "")) : [];
    if (vistoria) respostasVistasRef.current = new Set(respostas.map((resposta) => resposta.dataset.testid ?? ""));
    mostrarNovoConteudo(novas.at(-1) ?? null);
    // O pin é guardado em ref; somente conteúdo novo aciona este efeito.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analises, consultas, vistoria, complementos, enviando.length]);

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

  function inputDaCamera(): HTMLInputElement | null {
    return alvoCameraRef.current === "complemento" ? complementoCameraRef.current : cameraInputRef.current;
  }

  function abrirCamera(acionador?: HTMLElement | null, alvo: "roteiro" | "complemento" = "roteiro") {
    alvoCameraRef.current = alvo;
    if (cameraNoticeRead()) {
      inputDaCamera()?.click();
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
    inputDaCamera()?.click();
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

  function abrirPonto(ponto: PontoComplementavel) {
    envio.limparErro();
    setPontoAtivo(ponto);
  }

  function cancelarPonto() {
    if (enviandoComplemento) return;
    setPontoAtivo(null);
    envio.limparErro();
    alvoCameraRef.current = "roteiro";
  }

  async function recarregarEstado(scope: string) {
    try {
      const [atualizada, lista] = await Promise.all([buscarVistoria(vistoriaId), listarComplementos(vistoriaId)]);
      if (!mountedRef.current || scopeRef.current !== scope) return;
      aplicarVistoriaAtualizada(atualizada);
      if (Array.isArray(lista)) setComplementos((atual) => lista.reduce(atualizarLista, atual));
    } catch {
      // a próxima consulta periódica reconcilia
    }
  }

  function concluirEnvioComplemento(criado: ComplementoFotografico, scope: string) {
    setComplementos((atual) => atualizarLista(atual, criado));
    setPontoAtivo(null);
    alvoCameraRef.current = "roteiro";
    void recarregarEstado(scope);
  }

  async function onComplementoFiles(files: FileList | null) {
    if (!pontoAtivo) return;
    // O ponto é capturado antes de qualquer await: trocar de ponto não muda esta tentativa.
    const intencao = iniciarComplemento(pontoAtivo.origem, "CAPTURA");
    if (intencao.tipo !== "COMPLEMENTO") return;
    await envio.enviar(files, intencao.origem);
    if (complementoCameraRef.current) complementoCameraRef.current.value = "";
    if (complementoGalleryRef.current) complementoGalleryRef.current.value = "";
  }

  /**
   * Volta à revisão: a vistoria foi reaberta pelo envio, então reconsolida pelo fluxo atual (submeter)
   * e deixa o gerando devolver a pessoa ao ponto de origem. Nunca chama a formalização.
   */
  async function voltarParaRevisao(complemento: ComplementoFotografico) {
    if (!complementoInicial || voltandoParaRevisao || !vistoria) return;
    const scope = scopeRef.current;
    const destino = `/imovel/${vistoriaId}/gerando?origem=${formatarOrigem(complemento.origem)}&retorno=${complementoInicial.retorno}`;
    setVoltandoParaRevisao(true);
    setError("");
    try {
      if (vistoria.status === "EM_RASCUNHO" || vistoria.status === "FALHA_IA") {
        await submeterVistoria(vistoriaId, true);
      }
      if (mountedRef.current && scopeRef.current === scope) router.push(destino);
    } catch (reason: unknown) {
      if (mountedRef.current && scopeRef.current === scope) {
        setError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível voltar à revisão. Tente novamente.");
      }
    } finally {
      if (mountedRef.current) setVoltandoParaRevisao(false);
    }
  }

  async function compararDeNovo(complemento: ComplementoFotografico) {
    if (acaoComplemento) return;
    const scope = scopeRef.current;
    setAcaoComplemento(complemento.id);
    setError("");
    try {
      const pendente = await reanalisarComplemento(vistoriaId, complemento.id);
      if (mountedRef.current && scopeRef.current === scope) setComplementos((atual) => atualizarLista(atual, pendente));
    } catch (reason: unknown) {
      if (mountedRef.current && scopeRef.current === scope) {
        setError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível comparar de novo.");
      }
    } finally {
      if (mountedRef.current) setAcaoComplemento(null);
    }
  }

  async function seguirSemEsclarecimento(complemento: ComplementoFotografico) {
    if (acaoComplemento || !vistoria) return;
    const scope = scopeRef.current;
    const versao = vistoria.version;
    setAcaoComplemento(complemento.id);
    setError("");
    try {
      const dispensado = await dispensarComplemento(vistoriaId, complemento.id, versao);
      if (mountedRef.current && scopeRef.current === scope) setComplementos((atual) => atualizarLista(atual, dispensado));
    } catch (reason: unknown) {
      if (mountedRef.current && scopeRef.current === scope) {
        setError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível seguir sem este esclarecimento.");
        if (reason instanceof ApiError && reason.problem.status === 409) void recarregarEstado(scope);
      }
    } finally {
      if (mountedRef.current) setAcaoComplemento(null);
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
    soltarAncora(); // a pessoa mandou foto: volta a acompanhar o fim para ver o envio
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
            <h1>Ambiente</h1>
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

  // O selo conta ambientes com foto de visão geral; cobertura completa é outra coisa (ver checklist do ambiente).
  const ambientesComFoto = vistoria.ambientes
    .filter((a) => vistoria.imagens.some((img) => img.ambienteId === a.id && img.categoria === "VISAO_GERAL")).length;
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
    fotosRoteiro,
    analises,
  );
  // Veio da conferência/checklist só para esclarecer um ponto: a tela fica focada nele e o retorno vira a ação
  // principal, sem convidar a seguir o roteiro de fotos do ambiente nem a detalhar outros pontos.
  const modoRetorno = Boolean(complementoInicial && destinoRetorno(vistoriaId, complementoInicial.retorno));
  // Um convite de detalhe por ponto: se várias fotos mostram o mesmo achado, só a mais recente pergunta de novo.
  const cartoesPorFoto = pontosSemRepeticao(fotos.map((foto) => ({
    fotoId: foto.id,
    pontos: capacidadeComplemento && !modoRetorno && !cartoesDispensados.has(foto.id)
      ? pontosComplementaveis(foto.id, analises[foto.id])
        .filter((ponto) => podeNovoDetalhe(complementosDoPonto(complementos, ponto.origem)))
      : [],
  })));
  const elementoAlvo = proximoAlvo(itensRoteiro, elementoSelecionado);
  const checklistCompleto = etapa === "DETALHE" && itensRoteiro.length > 0 && roteiroCompleto(itensRoteiro);
  const podePularParaDetalhes = etapa === "VISAO_GERAL" && !refazerVisaoGeral && concluidas.length > 0;
  const complementoRetomado = modoRetorno
    ? complementos.find((item) => item.id === complementoInicial?.complementoId)
    : undefined;
  // Só volta com a comparação terminada: concluída ou com falha que a pessoa escolheu dispensar.
  const retornoPronto = Boolean(complementoRetomado && (complementoRetomado.statusAnalise === "CONCLUIDA"
    || (complementoRetomado.statusAnalise === "FALHOU" && complementoRetomado.dispensadoEm)));
  const avisoRetorno = retornoPronto
    ? complementoRetomado?.statusAnalise === "FALHOU"
      ? "Seguimos sem este esclarecimento. Volte à conferência para responder este ponto."
      : "Detalhe comparado. Volte à conferência para responder este ponto."
    : complementoRetomado?.statusAnalise === "FALHOU"
      ? "A comparação não terminou. Logo abaixo, compare de novo ou siga sem este esclarecimento."
      : "Comparando o detalhe com a foto original…";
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
  const tituloDoPonto = (complemento: ComplementoFotografico): string =>
    pontosComplementaveis(complemento.origem.imagemId, analises[complemento.origem.imagemId])
      .find((ponto) => ponto.origem.indiceAchado === complemento.origem.indiceAchado)?.titulo ?? "ponto indicado";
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
          <h1>{ambiente.nome}</h1>
          <span>Fotografar · {fotos.length} {fotos.length === 1 ? "foto enviada" : "fotos enviadas"}</span>
        </div>
        <span className="badge badge--info" aria-label={`${ambientesComFoto} de ${vistoria.ambientes.length} ambientes com foto`}>{ambientesComFoto}/{vistoria.ambientes.length}</span>
      </header>

      <RoomChecklistBar
        compact
        itens={itensRoteiro}
        ambienteNome={ambiente.nome}
        elementoAtivo={etapa === "DETALHE" ? elementoAlvo : null}
        onOpenChecklist={setChecklistAcionador}
      />

      {modoRetorno ? (
        <p className="complemento-retorno complemento-retorno-aviso" role="status" aria-label="Esclarecimento do ponto">
          {avisoRetorno}
        </p>
      ) : null}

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
              {complementoPorFoto.get(foto.id)
                ? <span id={`complemento-entry-${complementoPorFoto.get(foto.id)!.id}`}>Detalhe do ponto · {tituloDoPonto(complementoPorFoto.get(foto.id)!)}</span>
                : <span>Foto {index + 1} · {foto.categoria === "VISAO_GERAL" ? "Visão geral" : "Detalhe"}</span>}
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
                    aria-label={`Mais ações da foto ${index + 1}`}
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
            {(() => {
              const complemento = complementoPorFoto.get(foto.id);
              if (complemento) {
                const terminal = complemento.statusAnalise === "CONCLUIDA" || complemento.statusAnalise === "FALHOU";
                if (!terminal) return null;
                const falhouSemDispensa = complemento.statusAnalise === "FALHOU" && !complemento.dispensadoEm;
                return (
                  <>
                    <div data-testid={`resposta-${foto.id}`} className="chat-bubble chat-bubble--ai">
                      {respostaDoComplemento(complemento)}
                    </div>
                    {falhouSemDispensa ? (
                      <div className="complemento-entry__actions">
                        <button type="button" className="button button--secondary" disabled={acaoComplemento !== null}
                          onClick={() => void compararDeNovo(complemento)}>
                          Comparar de novo
                        </button>
                        <button type="button" className="button button--ghost" disabled={acaoComplemento !== null}
                          onClick={() => void seguirSemEsclarecimento(complemento)}>
                          Continuar sem este esclarecimento
                        </button>
                      </div>
                    ) : null}
                  </>
                );
              }
              if (consultas[foto.id] === "erro" || !["CONCLUIDA", "FALHOU"].includes(analise?.statusAnalise ?? foto.statusAnalise)) return null;
              const pontosCard = cartoesPorFoto.get(foto.id) ?? [];
              return (
                <>
                  <div data-testid={`resposta-${foto.id}`} className="chat-bubble chat-bubble--ai">
                    {respostaDaFoto(analise?.statusAnalise ?? foto.statusAnalise, analise, foto.id, {
                      alvo: foto.categoria === "DETALHE" ? foto.elementoAlvo : null,
                      alvoMarcado: itensRoteiro.some((item) => item.fotoId === foto.id),
                      categoria: foto.categoria,
                    })}
                  </div>
                  {pontosCard.length ? (
                    <section className="complemento-card" aria-label="Detalhar um ponto">
                      <h2>Quer reforçar algum ponto com uma foto de perto?</h2>
                      <ul>
                        {pontosCard.map((ponto) => (
                          <li key={`${ponto.origem.imagemId}-${ponto.origem.indiceAchado}`}>
                            <span><strong>{ponto.titulo}</strong>{ponto.localizacao ? ` · ${ponto.localizacao}` : ""}</span>
                            <button
                              type="button"
                              className="button button--secondary"
                              aria-label={`Detalhar ${ponto.titulo.toLowerCase()}${ponto.localizacao ? `, ${ponto.localizacao}` : ""}`}
                              disabled={enviandoComplemento}
                              onClick={() => abrirPonto(ponto)}
                            >
                              Detalhar
                            </button>
                          </li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        className="button button--ghost"
                        onClick={() => setCartoesDispensados((atual) => new Set(atual).add(foto.id))}
                      >
                        Não detalhar agora
                      </button>
                    </section>
                  ) : null}
                </>
              );
            })()}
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
        {modoRetorno ? null : <div className="chat-bubble chat-bubble--ai" aria-live="polite">{instrucao}</div>}
        {podePularParaDetalhes && !modoRetorno ? (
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
            Ir para os detalhes
          </button>
        ) : null}
      </div>
      {hasNewMessages ? (
        <button type="button" className="chat-region__new" onClick={scrollToLatest}>Novas mensagens ↓</button>
      ) : null}
      </div>

      <div className="screen__footer capture-screen__footer">
        {error ? <div className="form-alert" role="alert">{error}</div> : null}
        {modoRetorno && complementoInicial ? (
          <button
            type="button"
            className="button button--primary"
            disabled={!retornoPronto || voltandoParaRevisao}
            onClick={() => { if (complementoRetomado) void voltarParaRevisao(complementoRetomado); }}
          >
            {voltandoParaRevisao ? "Voltando…" : ROTULO_RETORNO[complementoInicial.retorno]}
          </button>
        ) : busy ? <p className="capture-screen__busy">Enviando fotos…</p> : (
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

      {pontoAtivo ? (
        <ComplementoCaptureSheet
          ponto={pontoAtivo}
          miniaturaOriginal={miniaturas[pontoAtivo.origem.imagemId]}
          enviando={enviandoComplemento}
          erro={erroComplemento}
          onCamera={(acionador) => abrirCamera(acionador, "complemento")}
          onGaleria={() => complementoGalleryRef.current?.click()}
          onCancelar={cancelarPonto}
        />
      ) : null}
      {avisoCamera ? <CameraPermissionSheet onAllow={continuarParaCamera} onDismiss={dispensarAvisoCamera} /> : null}
      <input ref={cameraInputRef} data-testid="camera-input" type="file" accept="image/*" capture="environment"
        style={{ display: "none" }} onChange={(event) => { void onFilesSelected(event.target.files); }} />
      <input ref={galleryInputRef} data-testid="gallery-input" type="file" accept="image/*" multiple
        style={{ display: "none" }} onChange={(event) => { void onFilesSelected(event.target.files); }} />
      <input ref={complementoCameraRef} data-testid="complemento-camera-input" type="file" accept="image/*" capture="environment"
        style={{ display: "none" }} onChange={(event) => { void onComplementoFiles(event.target.files); }} />
      <input ref={complementoGalleryRef} data-testid="complemento-gallery-input" type="file" accept="image/*"
        style={{ display: "none" }} onChange={(event) => { void onComplementoFiles(event.target.files); }} />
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
