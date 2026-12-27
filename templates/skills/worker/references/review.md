# Worker Routine: Review

## Procedure

1. **Machine checklist** — run declared checks for changed paths; any failure stops (`NOT VERIFIED`).
2. **Spec conformance** — with a spec (path in plan.md), give `reviewer` spec, plan, diff; verify every R/AC against code, tests or runtime evidence; gaps/altered requirements block; record each R/AC verdict.
3. **Adversarial pass** — `reviewer` for `Planned`/cross-module/migration/security work; bounded `Direct`/`Mechanical` in-session. Probe invalid inputs and malformed shapes; partial writes or silent field drops; retries and unbounded timeouts; old-shape callers and drifted argument keys; schema/format contracts and timestamp normalization; path containment and lifecycle boundaries. Blocking = repro/done-predicate/requirement-or-AC/contract/security-boundary violation or regression; rest stays in `Open items`.
4. **Bounded re-review** — check only prior blockers, regression tests, and latest repair diff; don't reopen accepted areas or promote non-blocking findings.
5. **Repair budget** — one initial review + at most two automatic repair/re-review cycles; same-module repeat blockers or repair-induced regression stop for re-shape, narrower scope, or split; exhausted blockers stop `blocked`.
6. **Verdict** — emit `VERIFIED`, `NOT VERIFIED`, or `INCONCLUSIVE`; `INCONCLUSIVE never counts as a pass.`

## Evidence

Every verdict (`VERIFIED` or finding) requires severity, command/diff, observed output, expected contract/invariant, and failure scenario; never assume.

## Authority

Defer to `.ai-workflow/AGENTS.md` and `MEMORY.md`. Adds no gate, role, review axis, artifact or status value.
