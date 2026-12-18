# Agent Note: Bounded review and repair convergence

Status: implemented

English | [中文](2026-12-18-bounded-review-and-repair-convergence.zh.md)

## Problem

A single cross-module path-preflight repair in Braid dispatched 20 implementer sessions and 13 reviewer sessions over nearly three hours while every review returned `NOT VERIFIED`. The original defect was addressed early, but each fresh reviewer was asked to probe the full changed surface, so every repair round exposed another boundary conflict in the heuristic path parser or a regression introduced by the previous repair. Non-blocking documentation, translation, and edge-case observations also triggered another full repair-and-review cycle, and newly discovered protocol and modal surfaces expanded the review scope without a stop condition. The worker repeated "repair, run checks, dispatch a fresh reviewer" without a bounded exit or a design-reset decision.

## Decision

- A review separates blocking defects from non-blocking observations. A finding is blocking only when it violates the original reproduction, done predicate, explicit contract or invariant, security boundary, or causes a regression; style, speculative, and out-of-plan observations stay in `Open items` and do not change an otherwise passing verdict.
- The initial review covers the changed surface; a re-review is bounded to prior blocking findings, their regression tests, and the latest repair diff for regressions, without reopening unrelated accepted areas or promoting new non-blocking observations to blockers.
- One initial review is followed by at most two automatic repair/re-review cycles. Repeated blocking findings in the same function or module, or a repair-induced regression there, stop automatic repair for a re-shape with a clearer grammar, parser, tokenizer or state machine, a narrower done predicate and non-goals, or a follow-up split; an exhausted budget with remaining blockers stops as `blocked` instead of starting another full review.
- The plan freezes a falsifiable done predicate with its supported input and behavior boundary plus explicit non-goals. Adjacent defects, extra files, and interface or schema surfaces discovered later are recorded as follow-ups or explicit plan amendments instead of silently enlarging the current loop.
- For heuristic parsing, state machines, format contracts, and boundary logic, an acceptance matrix is built before review: table-driven or property-based boundary cases plus permanent regression tests for every reviewer reproduction. Implementers run the affected boundary matrix and related full checks, not only newly added examples.
- The rules ship in `templates/skills/worker/references/plan.md`, `templates/skills/worker/references/feature.md`, `templates/skills/worker/references/review.md`, `templates/skills/worker/references/finish.md`, `templates/agents/reviewer.md`, `README.md`, and `MEMORY.md`, guarded by shipped-content assertions in `tests/behavior/worker-bundle-content.test.ts`; they add no gate, role, review axis, artifact, or status value.

## Alternatives considered

- **Keep fresh full-surface adversarial review until `VERIFIED`.** Declined: an open-ended adversarial mandate can always construct another boundary input for a heuristic parser, so the review has no finite convergence condition and repeatedly reopens accepted areas.
- **Enforce the budget and severity rules in a CLI gate.** Declined: these are generator-side instructions for reviewer and primary behavior, not mechanically observable runtime state; adding a CLI gate would change the no-gate contract while still not proving native model compliance.
- **Add only a severity filter without a repair budget or design reset.** Declined: filtering Low and Medium findings would stop some rounds, but repeated blocking findings in the same parser would still trigger endless rule patching instead of a re-shape or scope decision.
- **Keep extending the path heuristic with more boundary rules.** Declined: free-form text path detection contains genuinely ambiguous cases where rules conflict, and the delivered session showed each repair creating the next counterexample; narrowing the contract or replacing the heuristic is the bounded response.

## Consequences

- Review cycles are bounded by explicit blocking criteria and a repair budget, while non-blocking suggestions and documented residual boundaries remain visible in `Open items` and can ship without another round.
- Repeated same-module failures now trigger a visible re-shape, narrowing, or follow-up decision instead of an unbounded fresh-review loop, and plans keep their done predicate and write scope explicit.
- Boundary regressions become durable acceptance-matrix tests instead of one-off review probes, reducing repair-induced regressions.
- No supersession: [Workflow semantics, durable state progression and role-scoped context](2026-11-02-workflow-semantics-context.md) keeps its separate status, judgment, delegation, and context domains; this record adds bounded review and repair convergence without changing their semantics. [Execution parallelism, write-path ownership and validation cadence](2026-12-08-workflow-execution-parallelism-and-efficiency.md) keeps its frozen-schedule, ownership, leaf-budget, and validation-cadence decisions; review convergence is independent of those cost controls.
- Evidence is limited to shipped-content tests and the recorded session behavior; it does not claim native host enforcement or a measured runtime speedup.
