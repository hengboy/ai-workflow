---
name: worker
description: Lightweight workflow router. Use for /worker to load one on-demand stage playbook with minimal resident context.
---

# Worker

## Authority deferral

In an adopted project, `.ai-workflow/AGENTS.md` and `MEMORY.md` stay authoritative. This skill adds no gate, role, review axis, artifact or status value.

## Resident rules

1. Stay inside authorized scope; never add gates or status values.
2. Decide reversible choices directly; stop only for deployment, data deletion, force-push, or external messages.
3. Classify every change as `Direct`, `Planned`, or `Mechanical`.
4. For any `Planned` change (new capability, cross-module, interface/format, migration, or `>= 2` independent units), load `references/feature.md` before editing and dispatch fresh `implementer` (`scout` for multi-file lookup; `reviewer` via `references/review.md`); only single-module bounded `Direct` or `Mechanical` edits run directly. Load one playbook per stage; never preload all references.
5. Prove completion empirically by changed surface with CLI checks/tests; never finish by assumption or guessing.

## Route

| Stage | Playbook | Use for |
| --- | --- | --- |
| Plan | `references/plan.md` | Scope a `Planned` change |
| Split | `references/split.md` | Split parallel multi-unit/repo work |
| Feature | `references/feature.md` | Required before `Planned` or cross-module edits |
| Workspace | `references/workspace.md` | Coordinate `.gitmodules` plans |
| Review | `references/review.md` | Required checks and `reviewer` pass |
| Finish | `references/finish.md` | Validate, refresh docs/index, commit |

## Report

Return four fields only: `Status`, `Summary`, `Evidence` (observed command/diff vs expected), `Open items` (unproved gaps block done).
