import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RoomChecklistBar } from "./RoomChecklistBar";

describe("RoomChecklistBar", () => {
  it("não renderiza nada se elementosSugeridos estiver vazio ou não informado", () => {
    const { container: c1 } = render(
      <RoomChecklistBar elementosSugeridos={[]} elementosVisiveis={[]} />
    );
    expect(c1.firstChild).toBeNull();

    const { container: c2 } = render(
      <RoomChecklistBar elementosSugeridos={undefined} elementosVisiveis={[]} />
    );
    expect(c2.firstChild).toBeNull();
  });

  it("renderiza chips para todos os elementos sugeridos em estado pendente por padrão", () => {
    const sugeridos = ["PAREDES", "PISO_RODAPE", "TETO_FORRO"];
    render(
      <RoomChecklistBar
        elementosSugeridos={sugeridos}
        elementosVisiveis={[]}
        ambienteNome="Sala"
      />
    );

    expect(screen.getByTestId("room-checklist-bar")).not.toBeNull();
    expect(screen.getByText("paredes")).not.toBeNull();
    expect(screen.getByText("piso e rodapé")).not.toBeNull();
    expect(screen.getByText("teto")).not.toBeNull();

    expect(screen.getByTestId("checklist-progresso-contador").textContent).toBe("0 de 3 cobertos");

    const chipParedes = screen.getByTestId("chip-PAREDES");
    expect(chipParedes.getAttribute("data-coberto")).toBe("false");
    expect(chipParedes.className).toContain("room-checklist-chip--pendente");
    expect(screen.getByTestId("circle-icon-PAREDES")).not.toBeNull();
  });

  it("marca chips como cobertos quando aparecem em elementosVisiveis", () => {
    const sugeridos = ["PAREDES", "PISO_RODAPE", "PORTA"];
    const visiveis = ["paredes", "PORTA"];

    render(
      <RoomChecklistBar
        elementosSugeridos={sugeridos}
        elementosVisiveis={visiveis}
        ambienteNome="Quarto"
      />
    );

    expect(screen.getByTestId("checklist-progresso-contador").textContent).toBe("2 de 3 cobertos");

    const chipParedes = screen.getByTestId("chip-PAREDES");
    expect(chipParedes.getAttribute("data-coberto")).toBe("true");
    expect(chipParedes.className).toContain("room-checklist-chip--coberto");
    expect(screen.getByTestId("check-icon-PAREDES")).not.toBeNull();

    const chipPiso = screen.getByTestId("chip-PISO_RODAPE");
    expect(chipPiso.getAttribute("data-coberto")).toBe("false");
    expect(chipPiso.className).toContain("room-checklist-chip--pendente");

    const chipPorta = screen.getByTestId("chip-PORTA");
    expect(chipPorta.getAttribute("data-coberto")).toBe("true");
    expect(chipPorta.className).toContain("room-checklist-chip--coberto");
    expect(screen.getByTestId("check-icon-PORTA")).not.toBeNull();

    const progressbar = screen.getByRole("progressbar");
    expect(progressbar.getAttribute("aria-valuenow")).toBe("67");
  });

  it("chama onElementoClick ao clicar no chip", () => {
    const onClick = vi.fn();
    const sugeridos = ["PAREDES", "PORTA"];

    render(
      <RoomChecklistBar
        elementosSugeridos={sugeridos}
        elementosVisiveis={["PAREDES"]}
        onElementoClick={onClick}
      />
    );

    fireEvent.click(screen.getByTestId("chip-PORTA"));
    expect(onClick).toHaveBeenCalledWith("PORTA");
  });

  it("marca 100% de cobertura quando todos os itens sugeridos foram vistos", () => {
    const sugeridos = ["PAREDES", "TETO_FORRO"];
    const visiveis = ["PAREDES", "TETO_FORRO", "ELEMENTO_EXTRA"];

    render(
      <RoomChecklistBar
        elementosSugeridos={sugeridos}
        elementosVisiveis={visiveis}
      />
    );

    expect(screen.getByTestId("checklist-progresso-contador").textContent).toBe("2 de 2 cobertos");
    const progressbar = screen.getByRole("progressbar");
    expect(progressbar.getAttribute("aria-valuenow")).toBe("100");
  });

  it("destaca visualmente o elemento ativo com Target icon e tag Próximo", () => {
    const sugeridos = ["PAREDES", "TETO_FORRO", "PORTA"];
    const visiveis = ["PAREDES"];

    render(
      <RoomChecklistBar
        elementosSugeridos={sugeridos}
        elementosVisiveis={visiveis}
        elementoAtivo="TETO_FORRO"
      />
    );

    const chipTeto = screen.getByTestId("chip-TETO_FORRO");
    expect(chipTeto.getAttribute("data-ativo")).toBe("true");
    expect(chipTeto.className).toContain("room-checklist-chip--ativo");
    expect(chipTeto.getAttribute("aria-current")).toBe("true");
    expect(screen.getByTestId("target-icon-TETO_FORRO")).not.toBeNull();
    expect(screen.getByText("Próximo")).not.toBeNull();

    const chipPorta = screen.getByTestId("chip-PORTA");
    expect(chipPorta.getAttribute("data-ativo")).toBe("false");
    expect(chipPorta.className).not.toContain("room-checklist-chip--ativo");
    expect(screen.queryByTestId("target-icon-PORTA")).toBeNull();
  });
});
