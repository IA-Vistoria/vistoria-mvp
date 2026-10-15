import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { CampoSenha } from "./campo-senha";

describe("CampoSenha (F1)", () => {
  it("alterna entre oculto e visível sem perder o valor nem enviar o formulário", async () => {
    const user = userEvent.setup();
    const enviar = vi.fn((e: React.FormEvent) => e.preventDefault());
    render(
      <form onSubmit={enviar}>
        <label htmlFor="s">Senha</label>
        <CampoSenha id="s" defaultValue="segredo123" />
      </form>,
    );
    const campo = screen.getByLabelText("Senha") as HTMLInputElement;
    expect(campo.type).toBe("password");

    const alternar = screen.getByRole("button", { name: "Mostrar o que foi digitado" });
    expect(alternar.getAttribute("aria-pressed")).toBe("false");
    expect(alternar.getAttribute("aria-controls")).toBe("s");
    await user.click(alternar);

    expect(campo.type).toBe("text");
    expect(campo.value).toBe("segredo123");
    expect(screen.getByRole("button", { name: "Ocultar o que foi digitado" }).getAttribute("aria-pressed")).toBe("true");
    expect(enviar).not.toHaveBeenCalled();
  });
});
