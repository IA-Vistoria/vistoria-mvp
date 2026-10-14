"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Camera } from "lucide-react";

import { cameraNoticeRead, markCameraNoticeRead } from "./camera-permission";
import { CameraPermissionSheet } from "./CameraPermissionSheet";
import { ComplementoCaptureSheet } from "./ComplementoCaptureSheet";
import { montarParametrosComplemento, type PontoComplementavel, type RetornoComplemento } from "./complemento-captura";
import { useEnvioComplemento } from "./use-envio-complemento";
import type { ComplementoFotografico } from "./types";
import { buscarEvidenciaUrl } from "./vistoria-service";

interface EsclarecerPorFotoProps {
  vistoriaId: number;
  /** Versão da vistoria lida pela tela; o servidor recusa se ficou desatualizada. */
  versao: number;
  ambienteId: number;
  ponto: PontoComplementavel;
  /** Tela de onde a pessoa veio: a captura devolve para ela depois da comparação. */
  retorno: Exclude<RetornoComplemento, "CAPTURA">;
  desabilitado?: boolean;
  rotulo?: string;
}

/**
 * Esclarecimento de um ponto a partir da revisão. O envio reabre a vistoria de forma atômica no
 * servidor (nada de reabrir daqui); a pessoa segue para a captura, onde acompanha a comparação.
 */
export function EsclarecerPorFoto({
  vistoriaId,
  versao,
  ambienteId,
  ponto,
  retorno,
  desabilitado = false,
  rotulo = "Fotografar o detalhe deste ponto",
}: EsclarecerPorFotoProps) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [avisoCamera, setAvisoCamera] = useState(false);
  const [original, setOriginal] = useState<string | null | undefined>(undefined);
  const acionadorRef = useRef<HTMLButtonElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galeriaRef = useRef<HTMLInputElement>(null);
  const montadoRef = useRef(true);
  const urlRef = useRef<string | null>(null);

  useEffect(() => {
    montadoRef.current = true;
    return () => { montadoRef.current = false; };
  }, []);

  const envio = useEnvioComplemento({
    vistoriaId,
    ambienteId,
    versao,
    atual: () => montadoRef.current,
    aoConcluir: (criado: ComplementoFotografico) => {
      setAberto(false);
      router.push(`/imovel/${vistoriaId}/captura/${ambienteId}?${montarParametrosComplemento(criado.id, retorno)}`);
    },
  });

  // A foto original só é baixada quando a pessoa abre o sheet e é liberada ao fechar.
  useEffect(() => {
    if (!aberto) return;
    let ativo = true;
    buscarEvidenciaUrl(vistoriaId, ponto.origem.imagemId)
      .then((url) => {
        if (!ativo) {
          URL.revokeObjectURL?.(url);
          return;
        }
        urlRef.current = url;
        setOriginal(url);
      })
      .catch(() => { if (ativo) setOriginal(null); });
    return () => {
      ativo = false;
      if (urlRef.current) URL.revokeObjectURL?.(urlRef.current);
      urlRef.current = null;
      setOriginal(undefined);
    };
  }, [aberto, vistoriaId, ponto.origem.imagemId]);

  function fechar() {
    if (envio.enviando) return;
    setAberto(false);
    envio.limparErro();
    requestAnimationFrame(() => acionadorRef.current?.focus());
  }

  function pedirCamera(acionador: HTMLElement) {
    void acionador;
    if (cameraNoticeRead()) {
      cameraRef.current?.click();
      return;
    }
    setAvisoCamera(true);
  }

  async function aoEscolher(files: FileList | null) {
    await envio.enviar(files, ponto.origem);
    if (cameraRef.current) cameraRef.current.value = "";
    if (galeriaRef.current) galeriaRef.current.value = "";
  }

  return (
    <>
      <button
        ref={acionadorRef}
        type="button"
        className="button button--secondary esclarecer-por-foto__abrir"
        disabled={desabilitado}
        onClick={() => { envio.limparErro(); setAberto(true); }}
      >
        <Camera size={18} aria-hidden="true" />
        {rotulo}
      </button>
      {aberto ? (
        <ComplementoCaptureSheet
          ponto={ponto}
          miniaturaOriginal={original}
          enviando={envio.enviando}
          erro={envio.erro}
          onCamera={pedirCamera}
          onGaleria={() => galeriaRef.current?.click()}
          onCancelar={fechar}
        />
      ) : null}
      {avisoCamera ? (
        <CameraPermissionSheet
          onAllow={() => { markCameraNoticeRead(); setAvisoCamera(false); cameraRef.current?.click(); }}
          onDismiss={() => setAvisoCamera(false)}
        />
      ) : null}
      <input ref={cameraRef} data-testid="esclarecer-camera-input" type="file" accept="image/*" capture="environment"
        style={{ display: "none" }} onChange={(event) => { void aoEscolher(event.target.files); }} />
      <input ref={galeriaRef} data-testid="esclarecer-gallery-input" type="file" accept="image/*"
        style={{ display: "none" }} onChange={(event) => { void aoEscolher(event.target.files); }} />
    </>
  );
}
