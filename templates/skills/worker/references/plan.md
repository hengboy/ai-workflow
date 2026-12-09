# Worker Playbook: Plan

## Default artifact

Default to a single-file plan at `.ai-workflow/plans/<YYYYMMDD-slug>/plan.md` (no `spec.md`, `.zh.md`, or `.i18n.yaml`).

Required sections:
1. **Done predicate** — one falsifiable observable outcome.
2. **Scope / Non-goals** — touched boundary and untouched adjacent behavior.
3. **Units** — verifiable outcomes with exact write paths, check command, and dependencies; never split by file or layer.
4. **Harness** — pre-change baseline and old-vs-new check.
5. **Risks** — likeliest failure and ruling-out evidence.

## Procedure

1. **Frame** — stated request, outcome, classification (outcome/means/symptom), predicate, scope, strictness.
2. **Shape** — fix types, signatures, and module boundaries before steps.
3. **Units** — dependency order; highest-risk unknowns and harness first.
4. **Harness** — record baseline command and result.
5. **Write** — write single-file plan; freeze only in strict mode.

## Strict mode (opt-in)

Use bilingual six-file mode only if a trigger holds (state which on line 1):
1. Cross-repo plan with `.gitmodules` submodules.
2. Public interface or persistent format change.
3. Data or schema migration.

## Authority

Defer to `.ai-workflow/AGENTS.md` and `MEMORY.md`. Adds no gate, role, review axis, artifact or status value.
