# ai-workflow

A self-contained macOS/Node.js 22 CLI for installing lightweight, machine-verified workflow skills across Codex, Claude Code, OpenCode, and Antigravity.

Version 1.0 replaces the legacy nine-role / 44k-contract orchestration model with a single authoritative three-layer architecture — **minimal L1 resident contract + on-demand L2 `/worker` routines + L3 executable validators** — so anyone running the workflow gets the same machine-verified evidence without carrying tens of thousands of resident prompt tokens.

The product does not execute, depend on, or provide compatibility for external workflow frameworks or provider APIs.

## Architecture (v1.0)

### L1: Minimal resident layer (≤ 2,000 code points)

- `.ai-workflow/AGENTS.md` (single-sourced from `templates/project/AGENTS.md`): behavior constitution, `Direct` / `Planned` / `Mechanical` change routing, and the four-field report contract (`Status`, `Summary`, `Evidence`, `Open items`).
- `MEMORY.md`: project-owned current standards.

### L2: On-demand `/worker` routines (one routine per stage)

Ships under `templates/skills/worker/`:

| Stage | Routine | Purpose |
| --- | --- | --- |
| Plan | `references/plan.md` | Single-file plan at `.ai-workflow/plans/<YYYYMMDD-slug>/plan.md`, with requirement/acceptance traceability when a requirement spec is provided |
| Split | `references/split.md` | Concurrent unit derivation and `tasks/execution-order.yaml` phase ordering |
| Feature | `references/feature.md` | 7-step implementation loop (`Trace`, `Shape`, `Checkpoint`, `Delegate`, `Verify`, `Commit`, `Report`) carrying requirement/acceptance context into each unit |
| Workspace | `references/workspace.md` | On-demand `.gitmodules` multi-repo protocol (`distribute`, `status`, `audit`, `checkpoint`, submodule pinning) |
| Review | `references/review.md` | Fail-fast declared checks, spec/requirement acceptance-criterion conformance, initial adversarial review, bounded blocking-only re-review (at most two repair/re-review cycles before re-shape/narrow/split), and evidence triplet (`VERIFIED` / `NOT VERIFIED` / `INCONCLUSIVE`; `INCONCLUSIVE` never counts as a pass) |
| Finish | `references/finish.md` | Pre-commit validation, docs/navigation refresh, `$git-message` drafting, and scoped commit |

### L3: Executable verification layer

All machine validators retain their validation and phase-projection semantics (`plan dispatch` maps task surfaces onto the v1.0 tiered subagents `scout` and `implementer`): `plan validate`, `plan lint`, `plan pairing`, `plan dispatch`, `plan report`, `review packet`, `notes validate`, `notes list`, `notes pairing`, `notes archive`, `context validate`, `context locate`, `context rebuild`, `context refresh`, `context candidate`, `context discover`, `workspace distribute`, `workspace status`, `workspace audit`, `workspace checkpoint`, `execution *`, `memory lint`, `doctor`, `host smoke`, plus repository scripts `pnpm skill:lint`, `pnpm verify:changed`, `pnpm test:affected`, and `pnpm context:budget`.

## Development

```sh
corepack enable
pnpm install
pnpm check
pnpm exec tsx src/cli.ts --help
```

`pnpm check` runs `memory:lint`, `skill:lint`, `types:generate`, `typecheck`, `lint`, `build`, and `test`. CI (`.github/workflows/ci.yml`) additionally verifies `git diff --exit-code -- src/generated`. Adopted projects keep `.ai-workflow/` local and gitignored by default; run `ai-workflow init .` locally if you want to run `check:notes`, `verify:changed`, `test:affected`, or `context:budget` against this repository.

- `pnpm skill:lint`: advisory check over `templates/skills/*/SKILL.md` for trigger clauses (`Use (for|when|at)\b`) and flat >200-line skills without `references/`.
- `pnpm verify:changed -- <path>...`: read-only runner mapping changed paths via local `.ai-workflow/index/navigation.json` to owning feature tests and reporting `command => exit <code>`.
- `pnpm test:affected -- [--project <dir>] <path>...`: advisory test suggestion from `.ai-workflow/index/navigation.json`.
- `pnpm -s context:budget [--project <dir>] [--json] [--baseline <report.json>]`: deterministic Unicode code-point budget across `resident`, `primary`, `worker`, and `workspace` groups.

## CLI overview

```sh
ai-workflow install --host codex|claude|opencode|antigravity|all
ai-workflow uninstall --host codex|claude|opencode|antigravity|all
ai-workflow profile activate <name>
ai-workflow init /path/to/project
ai-workflow init /path/to/project --upgrade
ai-workflow sync [project] [--check]
ai-workflow plan validate|lint|dispatch|report|pairing --plan .ai-workflow/plans/<planId>
ai-workflow review packet --axis spec|standards --mode initial|recheck [options]
ai-workflow context validate|rebuild|refresh|candidate|locate|discover [--project .]
ai-workflow notes validate|list|pairing|archive [--project .]
ai-workflow workspace distribute|status|audit|checkpoint --plan <directory>
ai-workflow execution start|task|complete|event|pause|cancel|failure|resume|status|show|events|history|analytics
ai-workflow memory lint [--project .]
ai-workflow doctor [--project <root>] [--host <host>] [--plan <dir>] [--home <path>] [--json]
ai-workflow host smoke --host codex|claude|opencode|antigravity|all [--home <path>] [--live] [--keep]
```

## Shared skill installation

Skills ship from `templates/skills/` (`worker`, `git-message`, `setup-ai-workflow`, `sync-ai-workflow`, `switch-profile`, `deep-research`, `architecture-refactor`, `agent-text-audit`) and install host-neutrally once under `~/.agents/skills/` for all four hosts:

- Codex and OpenCode discover `~/.agents/skills/` directly.
- Claude Code resolves `~/.claude/skills` when symlinked to `~/.agents/skills/`.
- Antigravity registers one owned absolute-path entry with sorted `include_only` in `~/.gemini/config/skills.json` without copying or symlinking skills under `~/.gemini/`.
- Each installed host also receives one owned contract loading block (`<!-- ai-workflow:begin -->` … `<!-- ai-workflow:end -->`) in its global instruction file (`~/.codex/AGENTS.md`, `~/.claude/CLAUDE.md`, `~/.config/opencode/AGENTS.md`, `~/.gemini/AGENTS.md`; `~/.gemini/GEMINI.md` is never touched) and its native synchronization hook.
- Legacy nine-role agent templates are retired in v1.0 and replaced by three lightweight tiered subagents (`scout`, `implementer`, `reviewer`) shipped from `templates/agents/`. `install` renders them into each installed host's `agents/` directory (omitting model fields when no profile is active), and `profile activate <name>` records `active_profile` in `~/.config/ai-workflow/config.yaml` and injects per-host `model` and `reasoning_effort` settings from `~/.config/ai-workflow/profiles/<name>.yaml` (Antigravity renders only the `model` tier and emits a non-blocking warning if `reasoning_effort` is set).

### Tiered Subagent Profile Example (`~/.config/ai-workflow/profiles/<name>.yaml`)

```yaml
version: 1.0.0
agents:
  scout:
    codex: { model: gpt-5.6-luna, reasoning_effort: medium }
    claude: { model: haiku, reasoning_effort: medium }
    opencode: { model: gateway/deepseek-v4.1-flash, reasoning_effort: high }
    antigravity: { model: flash }
  implementer:
    codex: { model: gpt-5.6-luna, reasoning_effort: high }
    claude: { model: sonnet, reasoning_effort: high }
    opencode: { model: gateway/deepseek-v4.1-flash, reasoning_effort: high }
    antigravity: { model: inherit }
  reviewer:
    codex: { model: gpt-5.6-luna, reasoning_effort: xhigh }
    claude: { model: opus, reasoning_effort: max }
    opencode: { model: gateway/glm-5.3-flash, reasoning_effort: max }
    antigravity: { model: pro }
```

## Project initialization, synchronization and upgrade

- `ai-workflow init <project>` initializes `.ai-workflow/AGENTS.md`, `.ai-workflow/notes/`, `.ai-workflow/index/navigation.{json,md}`, `.gitignore`, and a minimal local `MEMORY.md` only if missing.
- `ai-workflow init <project> --upgrade` upgrades an existing adoption from the shipped v1.0 templates (replacing the five generated files under `.ai-workflow/` while preserving `MEMORY.md`, navigation, notes, and plans).
- `ai-workflow sync [project] [--check]` refreshes the five generated files from `https://github.com/hengboy/ai-workflow.git` (`main`) using a bounded temporary clone with no credential files or Git mutations.

## v0.2 to v1.0 Responsibility Mapping

| Retired v0.2 Artifact | v1.0 Owner |
| --- | --- |
| `templates/agents/{backend,frontend}.md` | `templates/skills/worker/references/feature.md` + `templates/agents/implementer.md` |
| `templates/agents/test.md` | `templates/skills/worker/references/feature.md` (`Verify`) + `templates/agents/implementer.md` + `pnpm verify:changed` |
| `templates/agents/file-explorer.md` | `ai-workflow context locate` + `templates/agents/scout.md` |
| `templates/agents/researcher.md` | `templates/agents/scout.md` + `templates/skills/deep-research/SKILL.md` |
| `templates/agents/git-operator.md` | `templates/skills/worker/references/finish.md` + `templates/skills/git-message/SKILL.md` |
| `templates/agents/documentation-maintainer.md` | `templates/skills/worker/references/finish.md` + `notes validate` + `memory lint` |
| `templates/agents/{spec-review,standards-review}.md` | `templates/skills/worker/references/review.md` + `templates/agents/reviewer.md` + adversarial replay suite |
| `templates/skills/planning/` | `templates/skills/worker/references/plan.md` + `plan validate` / `plan lint` |
| `templates/skills/plan-to-tasks/` | `templates/skills/worker/references/split.md` + `plan validate` |
| `templates/skills/coding/` & `references/{review,workspace}.md` | `templates/skills/worker/references/{feature,workspace,review,finish}.md` |
