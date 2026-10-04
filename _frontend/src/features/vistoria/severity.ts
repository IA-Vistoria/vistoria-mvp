import type { GravidadeAchado } from "./types";

export type SeverityVariant = "ok" | "warn" | "bad";

const BY_GRAVIDADE: Record<GravidadeAchado, SeverityVariant> = {
  BAIXA: "ok",
  MEDIA: "warn",
  ALTA: "bad",
  CRITICA: "bad",
};

export function severityVariant(gravidade: GravidadeAchado | null): SeverityVariant {
  return gravidade ? BY_GRAVIDADE[gravidade] : "warn";
}

export const SEVERITY_LABEL: Record<SeverityVariant, string> = {
  ok: "OK na foto",
  warn: "Checar",
  bad: "Atenção",
};

export const SEVERITY_BADGE_CLASS: Record<SeverityVariant, string> = {
  ok: "badge badge--ok",
  warn: "badge badge--warn",
  bad: "badge badge--bad",
};
