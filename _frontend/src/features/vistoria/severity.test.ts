import { describe, expect, it } from "vitest";
import { SEVERITY_LABEL, severityVariant } from "./severity";

describe("severity", () => {
  it("mapeia gravidade BAIXA para ok com rótulo Leve", () => {
    const variant = severityVariant("BAIXA");
    expect(variant).toBe("ok");
    expect(SEVERITY_LABEL[variant]).toBe("Leve");
  });

  it("mapeia MEDIA para Checar e CRITICA/ALTA para Atenção", () => {
    expect(SEVERITY_LABEL[severityVariant("MEDIA")]).toBe("Checar");
    expect(SEVERITY_LABEL[severityVariant("ALTA")]).toBe("Atenção");
    expect(SEVERITY_LABEL[severityVariant("CRITICA")]).toBe("Atenção");
  });
});
