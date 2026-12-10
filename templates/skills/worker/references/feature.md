# Worker Playbook: Feature

## When to load

Load for `Planned` implementation or non-trivial `Direct` fixes; trivial single-file `Direct` or `Mechanical` edits run directly.

## Procedure

1. **Trace** — read the plan or entry point first; use `scout` for multi-file or unknown call-chain lookup.
2. **Shape** — fix data shapes and interfaces first (state machines over booleans, tables over branches, typed models over assumptions).
3. **Checkpoint** — four lines: blocking step, parallel disjoint-file streams, shared mutable state split, and mode (dispatch vs direct).
4. **Delegate** — for >= 2 disjoint-file units (parallel streams or a frozen `tasks/execution-order.yaml` phase via `ai-workflow plan dispatch`) or a heavy isolated unit, you must dispatch a fresh `implementer` per unit with exact paths, shape, criteria, checks, and four-field report; never inline full files. Run bounded single-unit or small serial `Planned` steps directly.
5. **Verify** — prove affected surfaces empirically (commands for behavior; diff + checks for mechanical edits) vs expected; never assume or guess; `INCONCLUSIVE` never counts as a pass.
6. **Commit** — small ordered units leaving the repo usable.
7. **Report** — changes, observed evidence, and unproved gaps (blocking completion).

## Rules

1. **Single owner** — one owner per exact write path; never overlap concurrent writes.
2. **Fresh subagent** — dispatch a fresh `implementer` subagent per parallel or heavy isolated unit (`scout` for broad read-only lookup); run bounded direct or small serial steps in-session.
3. **Fix root cause** — reproduce, eliminate the root cause, and keep the proving test.

## Authority

Defer to `.ai-workflow/AGENTS.md` and `MEMORY.md`. Keep one worktree, one `implementation.yaml`, serial commits, and execution telemetry. Adds no gate, role, review axis, artifact or status value.
