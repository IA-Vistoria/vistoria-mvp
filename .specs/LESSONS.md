# LESSONS - auto-maintained by scripts/lessons.py

> Machine-owned. Do NOT hand-edit. Changes are overwritten on the next `lessons.py` write.
> Canonical state lives in `.specs/lessons.json`. Edit lessons only via the script.
> promote_threshold=2 distinct features · window_days=45 · quarantine_threshold=2

## Confirmed (load these at Specify/Design)

Corroborated across multiple features. Safe to apply as guidance.

_none_

## Candidates (under observation - do NOT load as guidance yet)

Seen once or not yet corroborated. Tracked, not trusted.

### L-001 - When an acceptance criterion lists several values, give each value its own test case instead of relying on one that matches by accident.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `tests` · harmful: 0
- features: correcoes-pos-revisao
- evidence: F01 _frontend/src/features/vistoria/verification-options.ts:32 (tests) (+1 more)
- last seen: 2026-10-09T21:42:14Z

### L-002 - When a rule applies only if all items match, test a mixed case where some items match and others do not.
- signal: `surviving_mutant` · recurrence: 1 feature(s) · scope: `tests` · harmful: 0
- features: correcoes-pos-revisao
- evidence: M11 _backend/src/main/java/br/com/vistoriapredial/vistoria/application/report/RelatorioPdfService.java:275 (tests)
- last seen: 2026-10-09T21:42:14Z

### L-003 - When a lookup prefers an exact match over a looser fallback, state in the spec the outcome when both rules point to different records.
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `spec` · harmful: 0
- features: correcoes-pos-revisao
- evidence: EMAIL-05 (validation.md, spec-precision gap 1) (spec)
- last seen: 2026-10-09T21:42:14Z

### L-004 - For layout-dependent criteria, pin the mechanism with a deterministic unit test; a browser E2E alone may not fail reliably.
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `tests` · harmful: 0
- features: correcoes-pos-revisao
- evidence: VER-01 (validation.md, spec-precision gap 2) (tests)
- last seen: 2026-10-09T21:42:14Z

### L-005 - Invalide consultas assíncronas anteriores antes de solicitar reanálise para impedir que respostas antigas encerrem a nova tentativa.
- signal: `gate_fail` · recurrence: 1 feature(s) · scope: `frontend/captura` · harmful: 0
- features: deploy-gemini-web
- evidence: GATE-1 (frontend/captura)
- last seen: 2026-10-12T20:42:29Z

### L-006 - Torne explícito o evento de API que consome a primeira resposta de uma fixture sequencial antes de disparar a próxima ação da interface.
- signal: `gate_fail` · recurrence: 1 feature(s) · scope: `frontend/tests` · harmful: 0
- features: deploy-gemini-web
- evidence: GATE-2 (frontend/tests)
- last seen: 2026-10-12T20:58:23Z

### L-007 - Fixtures de captura guiada precisam informar a qualidade da evidência compatível com a orientação esperada.
- signal: `gate_fail` · recurrence: 1 feature(s) · scope: `frontend/tests` · harmful: 0
- features: deploy-gemini-web
- evidence: GATE-3 (frontend/tests)
- last seen: 2026-10-13T01:58:33Z

## Quarantined (failed when applied - ignore)

A confirmed lesson that recurred alongside failure. Kept for the maintainer to review.

_none_
