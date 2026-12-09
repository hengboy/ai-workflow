# Worker Playbook: Feature

## Procedure

1. **Trace** — read the entry point and affected callers only.
2. **Shape** — fix data shapes first (state machines over booleans, tables over branches, typed models over assumptions).
3. **Checkpoint** — four lines: blocking step, parallel disjoint-file streams, shared mutable state split, minimal safe split (with single-worker reason).
4. **Delegate** — concise brief to `implementer` (or `scout` for read-only lookup) with exact paths, shape, success criteria, and four-field report; never inline full files.
5. **Verify** — run proving commands on affected surfaces; `INCONCLUSIVE` never counts as a pass.
6. **Commit** — small ordered units leaving the repo usable.
7. **Report** — what changed, why, and what remains unproved.

## Rules

1. **Single owner** — one owner per exact write path; never overlap concurrent writes.
2. **Fresh subagent** — dispatch a fresh `implementer` subagent per independent unit (use `scout` for read-only exploration).
3. **Fix root cause** — reproduce, eliminate the root cause, and keep the proving test.

## Authority

Defer to `.ai-workflow/AGENTS.md` and `MEMORY.md`. Keep one worktree, one `implementation.yaml`, serial commits, and execution telemetry. Adds no gate, role, review axis, artifact or status value.
