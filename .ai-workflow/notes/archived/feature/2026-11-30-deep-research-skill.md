# Agent Note: Deep research through primary-dispatched researcher sessions

Status: implemented
Archived: 2026-12-09

English | [中文](2026-11-30-deep-research-skill.zh.md)

## Problem

The workflow had no shipped method for one broad, multi-angle question. The read-only `researcher` role answers one objective per session, and a single session either covers every angle serially or grows one shared context, while ad hoc fan-out by the primary left the track count, per-track budget, evidence standard and synthesis shape unrecorded. A reusable capability had to keep primary-only dispatch, the read-only researcher, the report contract and the no-artifact boundary instead of adding a nested-dispatch agent, a browser path or a report file.

## Decision

- Ship `deep-research` as a host-neutral skill at `templates/skills/deep-research/SKILL.md` with `agents/openai.yaml` metadata, installed to all four hosts from the shared `~/.agents/skills` tree. It adds no role, permission, contract rule, review axis, gate, runtime artifact or command.
- Only the primary orchestrator executes the skill and remains the only dispatcher. It splits the question into 2-5 non-overlapping tracks before any dispatch, and each track carries a distinct sub-question, angle, time frame and source scope, the exact `.ai-workflow/AGENTS.md` and `MEMORY.md` paths and an 8-12 step budget; each track runs in one fresh `researcher` session that never dispatches another agent.
- Researchers verify claims against primary sources, quote exact evidence for every key number and return partial verified findings plus remaining gaps at budget end. The primary deduplicates the reports, flags every surviving conflict and uses at most one targeted follow-up and one fresh verification pass for a material gap.
- The synthesis stays in chat: a two-sentence summary, inline citations, observed facts separated from inference and an `Unresolved` section. The skill writes no file and creates no artifact; a durable artifact requires an exact authorized path and a write-capable role.
- OpenCode, Claude Code and Codex researchers have `webfetch` and `websearch`, Antigravity researchers have `search_web` only, and no browser automation is used. A missing or unavailable `researcher` role stops with a bounded support request instead of a silent direct search.
- The delivered prompt is a host-neutral rewrite that retains the multi-angle decomposition and primary-source discipline of Google's Gemini CLI DemoLab skill under the Apache License 2.0, with the attribution recorded in the skill.

## Alternatives considered

- **Merge the method into `templates/agents/researcher.md`.** Declined because the researcher cannot dispatch and one session would run the tracks serially under a larger context, which is the problem this capability addresses.
- **Grant `researcher` nested dispatch.** Declined because it breaks the primary-only dispatch invariant, requires a new leaf role and four-host renderer changes, and adds recursion and permission risk without improving evidence quality.
- **Merge the method into `planning` or `coding`.** Declined because research is not a change and the coding task model delegates one role per task rather than a fan-out.
- **Install the original DemoLab skill unchanged.** Declined because it depends on separate research and browser agents, an artifact directory and file writes this workflow does not provide, and it conflicts with the read-only researcher and the chat report contract.

## Consequences

- The content test is static evidence over the delivered prompt; it proves the required boundaries are present and makes no live model-compliance claim, so the primary remains the runtime gate.
- The report keeps the shipped 1,200/3,000 code-point targets. A track whose complete finding exceeds the target exposes the length exception and retains every source, number and gap instead of dropping evidence.
- The DemoLab original and this managed skill cannot share one name: only one `deep-research` occupies the shared path, and a pre-existing unowned copy is overwritten by the first managed install, so the operator checks or backs up that path before installing.
- No supersession applies. [Fresh sub-agent sessions for completed roles](../process/2026-10-14-fresh-subagent-sessions.md) still governs one fresh session per track, [Orchestrator context boundaries in delegated coding](../process/2026-10-17-orchestrator-context-boundaries.md) still governs bounded path-based evidence, [Workflow semantics, durable state progression and role-scoped context](../process/2026-11-02-workflow-semantics-context.md) still owns the Researcher contract row and role-scoped loading, and [Review evidence and shared skills](../process/2026-11-05-review-evidence-and-shared-skills.md) still owns the single shared skill tree. All four remain active and are cross-linked here.
