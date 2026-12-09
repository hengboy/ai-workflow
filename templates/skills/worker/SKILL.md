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
5. Rely on repository CLI checks and tests for mechanical enforcement.

## Route

| Stage | Playbook |
| --- | --- |
| Plan | `references/plan.md` |
| Split | `references/split.md` |
| Feature | `references/feature.md` |
| Workspace | `references/workspace.md` |
| Review | `references/review.md` |
| Finish | `references/finish.md` |

## Report

Return four fields only: `Status`, `Summary`, `Evidence`, `Open items`.
