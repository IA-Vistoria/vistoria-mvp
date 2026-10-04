const KEY = "vistoria:camOk";

export function hasCameraPermission(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function grantCameraPermission(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(KEY, "1");
  } catch {
    // Armazenamento indisponível (modo privado): a tela de permissão
    // só volta a aparecer com mais frequência, sem quebrar o fluxo.
  }
}
