import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn(),
  fetchEvidenceBlob: vi.fn(),
}));

import { apiFetch } from "@/lib/api";
import {
  buscarCapacidadesCaptura,
  buscarComplemento,
  buscarComplementoPorSolicitacao,
  dispensarComplemento,
  dispensarElementos,
  enviarComplemento,
  enviarImagem,
  listarComplementos,
  listarMinhasVistorias,
  reanalisarComplemento,
  revisarLote,
} from "./vistoria-service";
import type { ComplementoFotografico } from "./types";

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

  describe("complemento fotográfico", () => {
    const origem = { imagemId: 7, indiceAchado: 1, analiseHash: "a".repeat(64) };
    const solicitacaoId = "11111111-1111-4111-8111-111111111111";
    const comando = { ambienteId: 5, origem, version: 3, solicitacaoId };

    function complemento(sobrescrever: Partial<ComplementoFotografico> = {}): ComplementoFotografico {
      return {
        id: "22222222-2222-4222-8222-222222222222",
        solicitacaoId,
        imagemDetalheId: 40,
        ambienteId: 5,
        origem,
        statusAnalise: "PENDENTE",
        indicesAchadosRelacionados: [],
        limitacoes: [],
        dataCriacao: "2026-10-14T10:00:00Z",
        ...sobrescrever,
      };
    }

    it("envia um único multipart com a referência, a versão e a chave de idempotência", async () => {
      const arquivo = new File(["detalhe"], "detalhe.jpg", { type: "image/jpeg" });

      await enviarComplemento(10, comando, arquivo);

      const [url, options] = vi.mocked(apiFetch).mock.calls[0];
      expect(url).toBe("/vistorias/10/complementos");
      expect(url).not.toContain("storagePath");
      expect(options).toMatchObject({ method: "POST" });
      const body = options?.body as FormData;
      expect(body.get("solicitacaoId")).toBe(solicitacaoId);
      expect(body.get("ambienteId")).toBe("5");
      expect(body.get("imagemOrigemId")).toBe("7");
      expect(body.get("indiceAchado")).toBe("1");
      expect(body.get("analiseHash")).toBe("a".repeat(64));
      expect(body.get("version")).toBe("3");
      expect(body.getAll("file")).toHaveLength(1);
      expect((body.get("file") as File).name).toBe("detalhe.jpg");
      // o cliente nunca escolhe categoria, caminho nem alvo
      expect(body.has("categoria")).toBe(false);
      expect(body.has("elementoAlvo")).toBe(false);
    });

    it("reenviar a mesma tentativa reaproveita o mesmo UUID", async () => {
      const arquivo = new Blob(["detalhe"]);
      await enviarComplemento(10, comando, arquivo);
      await enviarComplemento(10, comando, arquivo);

      const ids = vi.mocked(apiFetch).mock.calls.map(([, options]) => (options?.body as FormData).get("solicitacaoId"));
      expect(ids).toEqual([solicitacaoId, solicitacaoId]);
    });

    it("lê lista, detalhe e capacidades com GET", async () => {
      vi.mocked(apiFetch).mockResolvedValueOnce([complemento()] as never);
      vi.mocked(apiFetch).mockResolvedValueOnce(complemento() as never);
      vi.mocked(apiFetch).mockResolvedValueOnce({ complementoFotografico: true } as never);

      await listarComplementos(10);
      await buscarComplemento(10, "abc");
      await buscarCapacidadesCaptura(10);

      expect(vi.mocked(apiFetch).mock.calls).toEqual([
        ["/vistorias/10/complementos"],
        ["/vistorias/10/complementos/abc"],
        ["/vistorias/10/capacidades"],
      ]);
    });

    it("retry e dispensa usam os verbos e o corpo do contrato", async () => {
      await reanalisarComplemento(10, "abc");
      await dispensarComplemento(10, "abc", 9);

      expect(vi.mocked(apiFetch).mock.calls[0]).toEqual(["/vistorias/10/complementos/abc/reanalise", { method: "POST" }]);
      expect(vi.mocked(apiFetch).mock.calls[1]).toEqual([
        "/vistorias/10/complementos/abc/dispensa",
        { method: "PUT", body: JSON.stringify({ version: 9 }) },
      ]);
    });

    it("capacidade ausente, recusada ou malformada não habilita o recurso", async () => {
      vi.mocked(apiFetch).mockRejectedValueOnce({ problem: { status: 404 } });
      await expect(buscarCapacidadesCaptura(10)).resolves.toEqual({ complementoFotografico: false });

      vi.mocked(apiFetch).mockResolvedValueOnce({} as never);
      await expect(buscarCapacidadesCaptura(10)).resolves.toEqual({ complementoFotografico: false });

      vi.mocked(apiFetch).mockResolvedValueOnce({ complementoFotografico: "true" } as never);
      await expect(buscarCapacidadesCaptura(10)).resolves.toEqual({ complementoFotografico: false });
    });

    it("lista ausente ou malformada não inventa complementos", async () => {
      vi.mocked(apiFetch).mockRejectedValueOnce({ problem: { status: 404 } });
      await expect(listarComplementos(10)).resolves.toEqual([]);

      vi.mocked(apiFetch).mockResolvedValueOnce({ erro: true } as never);
      await expect(listarComplementos(10)).resolves.toEqual([]);
    });

    it("erro diferente de ausência da API na lista continua sendo erro", async () => {
      vi.mocked(apiFetch).mockRejectedValueOnce({ problem: { status: 500 } });
      await expect(listarComplementos(10)).rejects.toMatchObject({ problem: { status: 500 } });
    });

    it("reconcilia a tentativa pelo UUID listado antes de reenviar", async () => {
      vi.mocked(apiFetch).mockResolvedValueOnce([
        complemento({ id: "outro", solicitacaoId: "99999999-9999-4999-8999-999999999999" }),
        complemento(),
      ] as never);

      await expect(buscarComplementoPorSolicitacao(10, solicitacaoId)).resolves.toMatchObject({ solicitacaoId });

      vi.mocked(apiFetch).mockResolvedValueOnce([] as never);
      await expect(buscarComplementoPorSolicitacao(10, solicitacaoId)).resolves.toBeNull();
    });

    it("a revisão em lote carrega a comparação a que a pessoa respondeu", async () => {
      await revisarLote(10, {
        membros: [{ imagemId: 7, indiceAchado: 1 }],
        decisao: "CONCORDO",
        complementoId: "abc",
      });

      expect(JSON.parse(vi.mocked(apiFetch).mock.calls[0][1]?.body as string)).toMatchObject({ complementoId: "abc" });
    });
  });
});
