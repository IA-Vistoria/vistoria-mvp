const KEY = "vistoria:camOk";

/**
 * Registra só que a pessoa leu a orientação sobre a câmera nesta sessão.
 * A permissão efetiva é do navegador/sistema, pedida ao abrir o input de captura;
 * este estado nunca representa concessão nativa.
 */
export function cameraNoticeRead(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function markCameraNoticeRead(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(KEY, "1");
  } catch {
    // Armazenamento indisponível (modo privado): a orientação só volta a
    // aparecer com mais frequência, sem quebrar o fluxo.
  }
}
