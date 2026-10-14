import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn(),
  fetchEvidenceBlob: vi.fn(),
}));

import { apiFetch } from "@/lib/api";
import { dispensarElementos, enviarImagem, listarMinhasVistorias } from "./vistoria-service";

describe("vistoria-service", () => {
  beforeEach(() => {
    vi.mocked(apiFetch).mockReset();
    vi.mocked(apiFetch).mockResolvedValue({} as never);
  });

  it("envia o alvo da única foto como query e preserva o arquivo no FormData", async () => {
    const arquivo = new File(["conteúdo"], "janela.jpg", { type: "image/jpeg" });

    await enviarImagem(10, 5, "DETALHE", arquivo, "JANELA_ESQUADRIA");

    expect(apiFetch).toHaveBeenCalledWith(
      "/vistorias/10/imagens?ambienteId=5&categoria=DETALHE&elementoAlvo=JANELA_ESQUADRIA",
      expect.objectContaining({ method: "POST", body: expect.any(FormData) }),
    );
    const options = vi.mocked(apiFetch).mock.calls[0][1];
    const arquivoEnviado = (options?.body as FormData).get("file") as File;
    expect(arquivoEnviado).toMatchObject({ name: "janela.jpg", type: "image/jpeg" });
  });

  it("omite alvo vazio do upload", async () => {
    await enviarImagem(10, 5, "DETALHE", new Blob(["conteúdo"]), null);

    expect(apiFetch).toHaveBeenCalledWith(
      "/vistorias/10/imagens?ambienteId=5&categoria=DETALHE",
      expect.anything(),
    );
  });

  it("substitui as dispensas pelo endpoint dedicado", async () => {
    await dispensarElementos(10, 5, ["PORTA", "TETO_FORRO"]);

    expect(apiFetch).toHaveBeenCalledWith(
      "/vistorias/10/ambientes/5/elementos-dispensados",
      {
        method: "PUT",
        body: JSON.stringify({ elementos: ["PORTA", "TETO_FORRO"] }),
      },
    );
  });

  it("pede o grupo ao servidor sem o filtro legado de ativas", async () => {
    await listarMinhasVistorias({ grupo: "AGENDADA", page: 1, size: 50 });
    expect(vi.mocked(apiFetch).mock.calls[0][0]).toBe("/vistorias/minhas?grupo=AGENDADA&page=1&size=50");
  });
});
