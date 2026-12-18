---
name: worker
description: Workflow router. Use for /worker to load one stage routine.
---

# Worker

## Contract

`.ai-workflow/AGENTS.md` and `MEMORY.md` govern. It adds no gate, role, review axis, artifact or status value.

## Rules

1. Stay in authorized scope; never add gates or status values.
2. Decide reversible choices directly; stop only before deployment, data deletion, force-push, or external messages.
3. Classify changes as `Direct`, `Planned`, or `Mechanical`.
4. For any `Planned` change, load `references/feature.md` before editing and dispatch fresh `implementer` (`scout` for lookup; `reviewer` via `references/review.md`); only single-module bounded `Direct` or `Mechanical` runs directly. Load one routine per stage.
5. Prove completion empirically by changed surface; never finish by assumption or guessing.

## Route

| Stage | Routine | Use |
| --- | --- | --- |
| Plan | `references/plan.md` | Scope change |
| Split | `references/split.md` | Parallel work |
| Feature | `references/feature.md` | Required before `Planned` or cross-module edits |
| Workspace | `references/workspace.md` | `.gitmodules` plans |
| Review | `references/review.md` | Checks + `reviewer` |
| Finish | `references/finish.md` | Validate, commit |

## Report

Four fields only: `Status`, `Summary`, `Evidence` (command/diff vs expected), `Open items` (unproved gaps block done).
