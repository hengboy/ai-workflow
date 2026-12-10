# Worker Playbook: Review

## Procedure

1. **Machine checklist** — run declared checks for changed paths (tests, typecheck, lint, content checks) and log pass/fail only. Any failure stops immediately (`NOT VERIFIED`).
2. **Adversarial pass** — dispatch an independent `reviewer` subagent for `Planned`, cross-module, interface/schema, migration, or security-boundary changes; bounded `Direct` or `Mechanical` changes may run in-session. Probe affected surfaces: invalid inputs and malformed shapes; partial writes or silent field drops; retries and unbounded timeouts; old-shape callers and drifted argument keys; schema/format contracts and timestamp normalization; path containment and lifecycle boundaries. Drop pure style, naming, or speculative future concerns.
3. **Verdict** — emit `VERIFIED`, `NOT VERIFIED`, or `INCONCLUSIVE`. `INCONCLUSIVE never counts as a pass.`

## Evidence

Every finding requires: 1) exact command, 2) actual output, 3) expected output grounded in contract or invariant.

## Authority

Defer to `.ai-workflow/AGENTS.md` and `MEMORY.md`. Adds no gate, role, review axis, artifact or status value.
