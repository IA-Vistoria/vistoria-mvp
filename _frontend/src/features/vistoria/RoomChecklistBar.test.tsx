import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RoomChecklistBar } from "./RoomChecklistBar";
import type { ItemRoteiro } from "./roteiro-captura";

function item(codigo: string, rotulo: string, estado: ItemRoteiro["estado"]): ItemRoteiro {
  return { codigo, rotulo, estado, fotoId: estado === "coberto" ? 10 : null };
}

describe("RoomChecklistBar", () => {
  it("modo compacto conserva progresso e alvo sem ocupar a conversa com a lista", () => {
    const abrir = vi.fn();
    render(<RoomChecklistBar compact itens={[item("PAREDES", "paredes", "coberto"), item("PORTA", "porta", "pendente")]}
      elementoAtivo="PORTA" ambienteNome="Sala" onOpenChecklist={abrir} />);
    expect(screen.getByTestId("checklist-progresso-contador").textContent).toContain("1 de 2");
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByTestId("checklist-dica")).toBeNull();
    expect(screen.getByText("Próximo: porta")).toBeDefined();
    const acionador = screen.getByRole("button", { name: "Ver checklist" });
    fireEvent.click(acionador);
    expect(abrir).toHaveBeenCalledWith(acionador);
  });

  it("não dá dica de detalhe durante a visão geral", () => {
    render(<RoomChecklistBar itens={[item("PORTA", "porta", "pendente")]} mostrarDica={false} />);
    expect(screen.queryByTestId("checklist-dica")).toBeNull();
  });

  it("não renderiza nada se não houver itens no roteiro", () => {
    const { container } = render(<RoomChecklistBar itens={[]} />);

    expect(container.firstChild).toBeNull();
  });

  it("mostra os quatro estados do roteiro e contabiliza somente os itens cobertos", () => {
    render(
      <RoomChecklistBar
        itens={[
          item("PAREDES", "paredes", "coberto"),
          item("PORTA", "porta", "dispensado"),
          item("TETO_FORRO", "teto", "em_analise"),
          item("JANELA_ESQUADRIA", "janela", "pendente"),
        ]}
        ambienteNome="Sala"
        elementoAtivo="JANELA_ESQUADRIA"
      />,
    );

    expect(screen.getByTestId("checklist-progresso-contador").textContent).toBe("1 de 4 cobertos · 1 dispensado");
    expect(screen.getByTestId("chip-PAREDES").getAttribute("data-estado")).toBe("coberto");
    expect(screen.getByTestId("chip-PORTA").getAttribute("data-estado")).toBe("dispensado");
    expect(screen.getByTestId("chip-TETO_FORRO").getAttribute("data-estado")).toBe("em_analise");
    expect(screen.getByTestId("chip-JANELA_ESQUADRIA").getAttribute("data-estado")).toBe("pendente");
    expect(screen.getByTestId("chip-PAREDES").className).toContain("room-checklist-chip--coberto");
    expect(screen.getByTestId("chip-PORTA").className).toContain("room-checklist-chip--dispensado");
    expect(screen.getByTestId("chip-TETO_FORRO").className).toContain("room-checklist-chip--em-analise");
    expect(screen.getByTestId("chip-JANELA_ESQUADRIA").className).toContain("room-checklist-chip--ativo");
    expect(screen.getByText("Coberto")).toBeDefined();
    expect(screen.getByText("Dispensado")).toBeDefined();
    expect(screen.getByText("Em análise")).toBeDefined();
    expect(screen.getByText("Pendente")).toBeDefined();
  });

  it("mostra a dica de enquadramento do próximo item", () => {
    render(
      <RoomChecklistBar
        itens={[item("JANELA_ESQUADRIA", "janela", "pendente")]}
        elementoAtivo="JANELA_ESQUADRIA"
      />,
    );

    expect(screen.getByTestId("checklist-dica").textContent).toContain("Dica para fotografar janela");
    expect(screen.getByTestId("checklist-dica").textContent).toContain("janela inteira");
  });

  it("permite selecionar um item pendente ou dispensado para fotografar", () => {
    const onElementoClick = vi.fn();
    render(
      <RoomChecklistBar
        itens={[
          item("PAREDES", "paredes", "coberto"),
          item("PORTA", "porta", "dispensado"),
          item("TETO_FORRO", "teto", "pendente"),
        ]}
        onElementoClick={onElementoClick}
      />,
    );

    fireEvent.click(screen.getByTestId("chip-PORTA"));
    fireEvent.click(screen.getByTestId("chip-TETO_FORRO"));

    expect(onElementoClick).toHaveBeenNthCalledWith(1, "PORTA");
    expect(onElementoClick).toHaveBeenNthCalledWith(2, "TETO_FORRO");
    expect(screen.getByTestId("chip-PAREDES").tagName).toBe("DIV");
  });

  it("expõe a ação de dispensar somente para um item pendente", () => {
    const onDispensarElemento = vi.fn();
    render(
      <RoomChecklistBar
        itens={[
          item("PORTA", "porta", "pendente"),
          item("TETO_FORRO", "teto", "em_analise"),
        ]}
        onDispensarElemento={onDispensarElemento}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Marcar porta como não tem aqui" }));

    expect(onDispensarElemento).toHaveBeenCalledWith("PORTA");
    expect(screen.queryByRole("button", { name: "Marcar teto como não tem aqui" })).toBeNull();
  });

  it("a barra de cobertura expõe contagens, não percentual, e dispensado não conta como coberto", () => {
    render(<RoomChecklistBar itens={[
      item("PAREDES", "paredes", "coberto"), item("PORTA", "porta", "dispensado"), item("PISO_RODAPE", "piso", "pendente"),
    ]} ambienteNome="Sala" />);

    const barra = screen.getByRole("progressbar", { name: "Cobertura do ambiente" });
    expect(barra.getAttribute("aria-valuenow")).toBe("1");
    expect(barra.getAttribute("aria-valuemax")).toBe("3");
    expect(barra.getAttribute("aria-valuetext")).toBe("1 de 3 cobertos · 1 dispensado");
    expect(screen.queryByText(/%/)).toBeNull();
    expect(barra.getAttribute("aria-label")).not.toMatch(/%/);
  });
});
