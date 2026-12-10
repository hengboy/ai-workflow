# Worker Playbook: Feature

## When to load

Required before editing any `Planned` or cross-module change (or `>= 2` independent units); single-module bounded `Direct` (e.g. fix + its test) or `Mechanical` edits run directly.

## Procedure

1. **Trace** — read the plan or entry point; dispatch `scout` for multi-file or unknown call-chain lookup.
2. **Shape** — fix data shapes and interfaces first (state machines over booleans, tables over branches, typed models over assumptions).
3. **Checkpoint** — print four lines before editing: blocking step, disjoint-file streams, shared mutable state split, and dispatch plan.
4. **Delegate** — for any `Planned` or cross-module change (or frozen `tasks/execution-order.yaml` via `ai-workflow plan dispatch`), dispatch fresh `implementer` per unit with exact paths, shape, criteria, checks, and four-field report; never inline full files or bypass dispatch as serial.
5. **Verify** — prove affected surfaces empirically (commands for behavior; diff + checks for mechanical edits) vs expected; never assume or guess; `INCONCLUSIVE` never counts as a pass.
6. **Commit** — small ordered units leaving the repo usable.
7. **Report** — changes, observed evidence, and unproved gaps (blocking completion).

## Rules

1. **Single owner** — one owner per exact write path; never overlap concurrent writes.
2. **Fresh subagent** — fresh `implementer` per unit for `Planned` or cross-module work (`scout` for multi-file lookup); direct only for single-module bounded `Direct` or `Mechanical` fixes.
3. **Fix root cause** — reproduce, eliminate the root cause, and keep the proving test.

## Authority

Defer to `.ai-workflow/AGENTS.md` and `MEMORY.md`. Keep one worktree, one `implementation.yaml`, serial commits, and execution telemetry. Adds no gate, role, review axis, artifact or status value.
