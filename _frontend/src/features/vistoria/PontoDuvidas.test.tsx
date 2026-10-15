import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PontoDuvidas } from "./PontoDuvidas";
import type { EntradaPlaybook } from "./playbook";

const entrada: EntradaPlaybook = {
  defeito: "UMIDADE_MOFO", elemento: null,
  pergunta: "Encoste a mão?", comoConferir: "Passe a palma da mão.",
  opcoes: [], pedido: "Solicitar à construtora a identificação da origem da umidade{em_elemento} no ambiente {ambiente}, antes do aceite.",
  porQueImporta: "Umidade costuma ter origem fora da superfície e tende a voltar.",
};

function renderizar(gravidade = "ALTA", confianca = "MEDIA") {
  return render(
    <PontoDuvidas entrada={entrada} gravidade={gravidade} confianca={confianca} ambiente="Sala" elemento="PAREDES" />,
  );
}

describe("PontoDuvidas", () => {
  afterEach(() => vi.restoreAllMocks());

  it("fica recolhido e oferece duas perguntas prontas", async () => {
    renderizar();
    expect(screen.getByText("Dúvidas sobre este ponto")).toBeDefined();
    const user = userEvent.setup();
    await user.click(screen.getByText("Dúvidas sobre este ponto"));
    expect(screen.getByRole("button", { name: "Isso é grave?" })).toBeDefined();
    expect(screen.getByRole("button", { name: "O que peço à construtora?" })).toBeDefined();
    expect(screen.queryByRole("status")?.textContent ?? "").toBe("");
  });

  it("'Isso é grave?' cita gravidade e confiança da análise, lembra que não é laudo e usa o playbook", async () => {
    renderizar("ALTA", "MEDIA");
    const user = userEvent.setup();
    await user.click(screen.getByText("Dúvidas sobre este ponto"));
    await user.click(screen.getByRole("button", { name: "Isso é grave?" }));
    const resposta = screen.getByRole("status").textContent ?? "";
    expect(resposta).toContain("gravidade alta");
    expect(resposta).toContain("confiança média");
    expect(resposta).toMatch(/não é um laudo/i);
    expect(resposta).toContain("tende a voltar");
  });

  it("'O que peço à construtora?' devolve o pedido do playbook com ambiente e elemento resolvidos", async () => {
    renderizar();
    const user = userEvent.setup();
    await user.click(screen.getByText("Dúvidas sobre este ponto"));
    await user.click(screen.getByRole("button", { name: "O que peço à construtora?" }));
    const resposta = screen.getByRole("status").textContent ?? "";
    expect(resposta).toContain("Solicitar à construtora a identificação da origem da umidade nas paredes no ambiente Sala, antes do aceite.");
    expect(resposta).toMatch(/se você confirmar/i);
  });

  it("não chama a IA nem a rede: tudo vem do playbook", async () => {
    const fetchEspiao = vi.spyOn(globalThis, "fetch");
    renderizar();
    const user = userEvent.setup();
    await user.click(screen.getByText("Dúvidas sobre este ponto"));
    await user.click(screen.getByRole("button", { name: "Isso é grave?" }));
    await user.click(screen.getByRole("button", { name: "O que peço à construtora?" }));
    expect(fetchEspiao).not.toHaveBeenCalled();
  });

  it("trocar de pergunta substitui a resposta (uma só região viva)", async () => {
    renderizar();
    const user = userEvent.setup();
    await user.click(screen.getByText("Dúvidas sobre este ponto"));
    await user.click(screen.getByRole("button", { name: "Isso é grave?" }));
    await user.click(screen.getByRole("button", { name: "O que peço à construtora?" }));
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(screen.getByRole("status").textContent).toContain("Solicitar à construtora");
  });
});
