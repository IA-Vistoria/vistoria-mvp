import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FormatoNaoSuportadoError, LADO_MAXIMO, prepararFoto } from "./photo-prep";

describe("prepararFoto", () => {
  const drawImage = vi.fn();
  const toBlob = vi.fn((callback: BlobCallback) => callback(new Blob(["reduzida"], { type: "image/jpeg" })));
  let canvas: HTMLCanvasElement | undefined;

  beforeEach(() => {
    drawImage.mockClear();
    toBlob.mockClear();
    const criar = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
      const elemento = criar(tag);
      if (tag === "canvas") {
        canvas = elemento as HTMLCanvasElement;
        Object.assign(canvas, { getContext: () => ({ drawImage }), toBlob });
      }
      return elemento;
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  function foto() {
    return new File(["original-grande"], "IMG_0001.HEIC.jpeg", { type: "image/jpeg" });
  }

  it("reduz o lado maior para o limite e gera JPEG com orientação do EXIF aplicada", async () => {
    const bitmap = { width: 4000, height: 3000, close: vi.fn() };
    const decodificar = vi.fn().mockResolvedValue(bitmap);
    vi.stubGlobal("createImageBitmap", decodificar);

    const preparada = await prepararFoto(foto());

    expect(decodificar).toHaveBeenCalledWith(expect.any(File), { imageOrientation: "from-image" });
    expect([canvas!.width, canvas!.height]).toEqual([LADO_MAXIMO, 1536]);
    expect(drawImage).toHaveBeenCalledWith(bitmap, 0, 0, LADO_MAXIMO, 1536);
    expect(toBlob).toHaveBeenCalledWith(expect.any(Function), "image/jpeg", 0.85);
    expect(preparada.name).toBe("IMG_0001.HEIC.jpg");
    expect(preparada.type).toBe("image/jpeg");
    expect(bitmap.close).toHaveBeenCalled();
  });

  it("não amplia foto menor que o limite", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width: 1200, height: 900, close: vi.fn() }));

    await prepararFoto(foto());

    expect([canvas!.width, canvas!.height]).toEqual([1200, 900]);
  });

  it("explica quando o formato não pode ser lido", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn().mockRejectedValue(new Error("decode")));

    await expect(prepararFoto(foto())).rejects.toThrow(FormatoNaoSuportadoError);
    await expect(prepararFoto(foto())).rejects.toThrow("Esse formato não é suportado. Tire a foto pelo botão da câmera.");
  });

  it("orienta especificamente para arquivos HEIC quando a decodificação falha", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn().mockRejectedValue(new Error("heic not supported")));
    const heicFile = new File(["bytes"], "foto_sala.heic", { type: "image/heic" });

    await expect(prepararFoto(heicFile)).rejects.toThrow(FormatoNaoSuportadoError);
    await expect(prepararFoto(heicFile)).rejects.toThrow("Fotos no formato HEIC não são suportadas pelo navegador. Por favor, tire a foto diretamente pelo botão da câmera.");
  });

  it("mantém o arquivo original em navegador sem decodificação de imagem", async () => {
    vi.stubGlobal("createImageBitmap", undefined);
    const original = foto();

    expect(await prepararFoto(original)).toBe(original);
  });
});
