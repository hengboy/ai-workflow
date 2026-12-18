# Worker Routine: Plan

## Default artifact

Single-file plan at `.ai-workflow/plans/<YYYYMMDD-slug>/plan.md` (no `spec.md`, `.zh.md`, `.i18n.yaml`).

Required sections:
1. **Done predicate** — one falsifiable outcome for original repro, supported boundary and observable pass; no open-ended claims.
2. **Scope / Non-goals** — touched boundary, untouched behavior, unsupported/ambiguous cases, follow-up/amendment destination.
3. **Units** — verifiable outcomes with exact write paths, check command, dependencies; never split by file or layer.
4. **Harness** — baseline and old-vs-new check; parsing/state-machine/format/boundary logic needs a table/property matrix first.
5. **Risks** — likeliest failure and ruling-out evidence, including heuristic conflicts.

## Procedure

1. **Frame** — request, classification, predicate, scope, strictness.
2. **Shape** — settle types/signatures/boundaries first; prefer deterministic grammar/tokenizers/state machines over conflicting string rules.
3. **Units** — dependency order; highest-risk unknowns and harness first.
4. **Harness** — record baseline command and result.
5. **Write** — write plan; freeze only in strict mode.

## Strict mode (opt-in)

Use only when a trigger holds (line 1):
1. Cross-repo plan with `.gitmodules` submodules.
2. Public interface or persistent format change.
3. Data or schema migration.

## Authority

Defer to `.ai-workflow/AGENTS.md` and `MEMORY.md`. Adds no gate, role, review axis, artifact or status value.
