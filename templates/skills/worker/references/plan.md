# Worker Routine: Plan

## Artifact

Single-file plan at `.ai-workflow/plans/<YYYYMMDD-slug>/plan.md`.

Required sections:
1. **Done predicate** — one falsifiable outcome for original repro, supported boundary and observable pass; no open-ended claims.
2. **Scope / Non-goals** — touched boundary, untouched behavior, unsupported/ambiguous cases, follow-up/amendment destination; include provided spec's non-goals, constraints, invariants.
3. **Spec traceability** — spec path, date/version, R/AC → Unit → verification evidence; `none` if absent.
4. **Units** — verifiable outcomes with R/AC IDs, exact write paths, check command, dependencies; never split by file or layer.
5. **Harness** — baseline and old-vs-new check; parsing/state-machine/format/boundary logic needs a table/property matrix first; UI/runtime criteria need proof.
6. **Risks** — likeliest failure and ruling-out evidence, including heuristic conflicts.

## Procedure

1. **Frame** — read request, contract and any spec; classification, predicate, scope; ask if provided spec is ambiguous/conflicting.
2. **Shape** — settle types/signatures/boundaries first; prefer deterministic grammar/state machines over conflicting string rules.
3. **Units** — dependency order; highest-risk unknowns and harness first.
4. **Harness** — record baseline command and result.
5. **Write** — write the plan.

## Authority

Defer to `.ai-workflow/AGENTS.md` and `MEMORY.md`. Adds no gate, role, review axis, artifact or status value.
