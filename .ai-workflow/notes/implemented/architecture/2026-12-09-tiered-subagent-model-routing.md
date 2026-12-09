# Agent Note: Tiered subagents with profile-driven model and reasoning effort

Status: implemented

English | [中文](2026-12-09-tiered-subagent-model-routing.zh.md)

## Problem

Retiring the legacy nine-role templates in v1.0 removed static host agent definitions entirely. As a result, dynamically dispatched subagents in `/worker` and `$deep-research` had no explicit model or reasoning effort bindings and defaulted to the primary session's model, causing routine read-only research and codebase lookup tracks to burn expensive primary-model tokens. Relying purely on per-call dynamic overrides is also insufficient across all four supported hosts: Codex gates dynamic overrides behind `multi_agent_v2`, Claude Code dynamic `Agent` calls only accept model aliases rather than full custom/gateway model IDs, and Antigravity exposes model tiers without per-subagent reasoning effort.

## Decision

- Replace the retired nine-role set with three lightweight, workload-tiered subagent templates under `templates/agents/`: `scout` (`tools: [read, search, web]` for read-only research and codebase exploration), `implementer` (`tools: [read, search, edit, shell]` for scoped implementation units), and `reviewer` (`tools: [read, search]` for independent adversarial review and evaluation judging).
- Restrict `schemas/profile.schema.json` `agents` keys directly to `["scout", "implementer", "reviewer"]` with no backward compatibility for legacy nine-role profiles, while expanding the `loadProfile` guard in `src/profile/index.ts` to reject all retired role names with an actionable migration error.
- Render all three templates into each managed host's `agents/` directory during `ai-workflow install` and `ai-workflow profile activate <name>` via `renderHost` in `src/install/render.ts`: Codex TOML (`model` and `model_reasoning_effort`), Claude Code Markdown (`model`, `effort`, `allowed-tools`), OpenCode v1/v2 Markdown (`model`, `variant`, `mode: subagent`, `permissions` with nested dispatch denied), and Antigravity Markdown (`model` tier omitted when unset or `inherit`, `subagent: true`, `mainAgent: false`, and non-blocking warning when `reasoning_effort` is supplied).
- When no profile is active (or a host/subagent entry is omitted), render the three templates without model or reasoning fields so subagents inherit host defaults cleanly.
- Wire on-demand skills (`templates/skills/deep-research/SKILL.md`, `templates/skills/worker/references/feature.md`, `templates/skills/worker/references/review.md`, `templates/skills/architecture-refactor/SKILL.md`, `templates/skills/agent-text-audit/SKILL.md`, and `templates/skills/switch-profile/SKILL.md`) to these three subagent names without modifying `.ai-workflow/AGENTS.md` or exceeding the L1/primary context budgets.

## Alternatives considered

- **Dynamic per-call model overrides without host agent files.** Declined: Codex does not reliably expose dynamic overrides when `multi_agent_v2` is disabled, and Claude Code's dynamic `Agent` tool rejects full custom model IDs.
- **Restoring the legacy nine-role templates.** Declined: nine discipline-based roles reintroduce unnecessary prompt surface, role overlap, and maintenance burden that v1.0 intentionally eliminated.
- **Keeping backward compatibility for legacy nine-role profile entries via a separate `subagents` key.** Declined: maintaining dual namespaces complicates schema and user configuration for retired roles that are no longer rendered.

## Consequences

- Read-only research tracks and exploration can be pinned to fast, low-cost models while implementation and adversarial review use stronger models or higher reasoning effort across Codex, Claude Code, OpenCode, and Antigravity.
- Legacy nine-role profiles fail fast during `loadProfile` with explicit migration guidance to `scout`, `implementer`, or `reviewer`.
- Antigravity remains limited to `model` tiers (`inherit`, `flash_lite`, `flash`, `pro`) because the host does not support per-subagent reasoning effort; supplying `antigravity.reasoning_effort` emits a non-blocking warning.
- Revisit this design if all four hosts natively support full custom model IDs and per-call reasoning effort overrides without static host agent files.
