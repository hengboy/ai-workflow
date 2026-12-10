# Worker Playbook: Split

## When to load

Load only when a plan requires concurrent execution across multiple independent units or participating repositories.

## Procedure

1. **Derive units** — turn each frozen plan unit into an independent task with exact `write_scope` paths derived strictly from the plan inventory (no directories, wildcards, or undeclared paths).
2. **Order phases** — group tasks by dependency depth into `tasks/execution-order.yaml` so every dependency sits in an earlier phase and same-phase `write_scope` lists stay disjoint.
3. **Cross-task verification** — when parallel implementation tasks share an integration boundary, add a strictly later `surface: test` task depending on them with test-only `write_scope`.
4. **Validate** — in strict mode, run `ai-workflow plan validate --plan <dir>` before starting execution, then use `ai-workflow plan dispatch --plan <dir>` to feed parallel disjoint-file units to `implementer` via `feature.md`.

## Authority

Defer to `.ai-workflow/AGENTS.md` and `MEMORY.md`. Adds no gate, role, review axis, artifact or status value.
