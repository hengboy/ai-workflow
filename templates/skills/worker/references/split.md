# Worker Playbook: Split

## When to load

Load only when a plan requires concurrent execution across multiple independent units or participating repositories.

## Procedure

1. **Derive units** — turn each frozen plan unit into a task with exact `write_scope` paths from the plan inventory (no directories, wildcards, or undeclared paths).
2. **Order phases** — group tasks by dependency depth into `tasks/execution-order.yaml` with dependencies in earlier phases and disjoint same-phase `write_scope`.
3. **Cross-task verification** — when parallel tasks share an integration boundary, add a later `surface: test` task depending on them with test-only `write_scope`.
4. **Validate** — in strict mode, run `ai-workflow plan validate --plan <dir>`, then `ai-workflow plan dispatch --plan <dir>` to feed disjoint-file units to `implementer` via `feature.md`.

## Authority

Defer to `.ai-workflow/AGENTS.md` and `MEMORY.md`. Adds no gate, role, review axis, artifact or status value.
