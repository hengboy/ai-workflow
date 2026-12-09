# Worker Playbook: Review

## Procedure

1. **Machine checklist** — run all declared checks for changed paths (unit/behavior tests, typecheck, lint, content checks) and log conclusions only. Stop immediately on any failure.
2. **Adversarial pass** — probe invalid inputs, partial writes, retries, and old-shape callers. Drop style, naming, or speculative future concerns.
3. **Verdict** — emit `VERIFIED`, `NOT VERIFIED`, or `INCONCLUSIVE`. `INCONCLUSIVE never counts as a pass.`

## Evidence

Every finding must provide three items:
1. Exact command.
2. Actual output.
3. Expected output grounded in contract or invariant.

## Authority

Defer to `.ai-workflow/AGENTS.md` and `MEMORY.md`. Adds no gate, role, review axis, artifact or status value.
