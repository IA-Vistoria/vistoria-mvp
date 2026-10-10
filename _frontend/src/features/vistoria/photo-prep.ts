/** Lado maior da foto enviada; 2048 px bastam para a análise visual e encurtam o envio no 4G. */
export const LADO_MAXIMO = 2048;
const QUALIDADE_JPEG = 0.85;

export class FormatoNaoSuportadoError extends Error {
  constructor(message = "Esse formato não é suportado. Tire a foto pelo botão da câmera.") {
    super(message);
    this.name = "FormatoNaoSuportadoError";
  }
}

export function isHeic(file: File): boolean {
  return (
    file.type === "image/heic" ||
    file.type === "image/heif" ||
    /\.(heic|heif)$/i.test(file.name)
  );
}

/**
 * Reduz e normaliza a foto no próprio celular: aplica a rotação do EXIF, limita o lado maior e regrava em JPEG.
 * Regravar também descarta os metadados, inclusive a localização do GPS.
 */
export async function prepararFoto(file: File): Promise<File> {
  if (typeof createImageBitmap !== "function") return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    if (isHeic(file)) {
      throw new FormatoNaoSuportadoError(
        "Fotos no formato HEIC não são suportadas pelo navegador. Por favor, tire a foto diretamente pelo botão da câmera.",
      );
    }
    throw new FormatoNaoSuportadoError();
  }
  try {
    const escala = Math.min(1, LADO_MAXIMO / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * escala);
    canvas.height = Math.round(bitmap.height * escala);
    const contexto = canvas.getContext("2d");
    if (!contexto) return file;
    contexto.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALIDADE_JPEG));
    if (!blob) return file;
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.jpg`, { type: "image/jpeg" });
  } finally {
    bitmap.close?.();
  }
}
