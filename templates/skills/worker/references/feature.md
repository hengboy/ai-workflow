# Worker Routine: Feature

## When to load

Required before editing any `Planned` or cross-module change; single-module bounded `Direct`/`Mechanical` runs directly.

## Procedure

1. **Trace** — read the plan/entry point and any spec; dispatch `scout` for multi-file or unknown call-chain lookup.
2. **Shape** — fix data shapes/interfaces first (state machines over booleans, tables over branches).
3. **Checkpoint** — before edits print: blocking step, disjoint files, shared state split, dispatch plan.
4. **Delegate** — for `Planned`/cross-module work, dispatch fresh `implementer` per unit with paths, shape, requirement/acceptance/UI excerpts, checks, four-field report; never inline full files or bypass dispatch as serial.
5. **Verify** — prove affected surfaces empirically and each mapped AC; never assume or guess; run boundary matrix, keep reviewer repros as regression tests, full checks.
6. **Commit** — small ordered units leaving the repo usable.
7. **Report** — changes, observed evidence, unproved gaps (blocking completion).

## Rules

1. **Single owner** — one owner per write path; no overlapping writes.
2. **Fresh subagent** — fresh `implementer` per unit for `Planned`/cross-module; direct for bounded `Direct`/`Mechanical`.
3. **Fix root cause** — reproduce, remove root cause, keep proving test.
4. **Scope freeze** — stay in plan done predicate/write scope; new defects/surfaces/files become follow-ups or amendments.
5. **Convergence** — after two same-module repair/re-review cycles or repair-induced regression, re-shape, narrow scope, or split; never a third loop.

## Authority

Defer to `.ai-workflow/AGENTS.md` and `MEMORY.md`. One worktree, one `implementation.yaml`, serial commits, telemetry. Adds no gate, role, review axis, artifact or status value.
