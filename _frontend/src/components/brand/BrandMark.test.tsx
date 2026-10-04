import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BrandMark } from "./BrandMark";

describe("BrandMark", () => {
  it("mostra o símbolo e o nome da marca", () => {
    render(<BrandMark />);

    expect(screen.getByText("V")).toBeDefined();
    expect(screen.getByText("Vistoria")).toBeDefined();
  });

  it("permite esconder o nome (uso compacto em cabeçalhos)", () => {
    render(<BrandMark withName={false} />);

    expect(screen.getByText("V")).toBeDefined();
    expect(screen.queryByText("Vistoria")).toBeNull();
  });
});
