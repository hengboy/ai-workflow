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
4. Load one playbook on demand per stage; never preload all references.
5. Prove completion empirically by changed surface with CLI checks/tests; never finish by assumption or guessing.

## Route

| Stage | Playbook | Use for |
| --- | --- | --- |
| Plan | `references/plan.md` | Scope and design a `Planned` change |
| Split | `references/split.md` | Split concurrent multi-unit or multi-repo work |
| Feature | `references/feature.md` | Implement features and non-trivial fixes |
| Workspace | `references/workspace.md` | Coordinate `.gitmodules` multi-repo plans |
| Review | `references/review.md` | Run checks and adversarial review |
| Finish | `references/finish.md` | Validate, refresh docs/index, and commit |

## Report

Return four fields only: `Status`, `Summary`, `Evidence` (observed command/diff vs expected), `Open items` (unproved gaps block done).
