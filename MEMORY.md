# Project memory

## v1.0 Standards

- Three-layer architecture: minimal L1 resident contract (`.ai-workflow/AGENTS.md` + `MEMORY.md`), on-demand L2 `/worker` playbooks (`plan`, `split`, `feature`, `workspace`, `review`, `finish`), and L3 CLI validators (`plan`, `notes`, `context`, `workspace`, `execution`, `memory lint`, `skill:lint`, `verify:changed`, `doctor`, `host smoke`).
- Shared skills install host-neutrally under `~/.agents/skills/` for Codex, Claude Code, OpenCode, and Antigravity (`~/.gemini/config/skills.json`); three tiered subagents (`scout`, `implementer`, `reviewer`) install per host from `templates/agents/` with profile-driven model and reasoning effort.
- Review uses fail-fast declared checks plus adversarial evidence (`VERIFIED`/`NOT VERIFIED`/`INCONCLUSIVE`; `INCONCLUSIVE` never passes).
- `.ai-workflow/index/navigation.json` and `schemas/**` (`pnpm types:generate`) are machine-authoritative.
