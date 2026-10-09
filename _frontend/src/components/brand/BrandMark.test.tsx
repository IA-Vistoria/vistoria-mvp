import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BrandMark } from "./BrandMark";

describe("BrandMark", () => {
  it("usa o logo horizontal original do V1", () => {
    render(<BrandMark />);

    expect(screen.getByRole("img", { name: "Vistoria" }).getAttribute("src"))
      .toBe("/v1/vistoria-logo-horizontal.svg");
  });

  it("usa o ícone original do V1 nos cabeçalhos compactos", () => {
    render(<BrandMark withName={false} />);

    expect(screen.getByRole("img", { name: "Vistoria" }).getAttribute("src"))
      .toBe("/v1/vistoria-icone.svg");
  });
});
