# Worker Playbook: Finish

## Procedure

1. **Pre-commit checks** — run every declared validation command on the changed scope (`pnpm check` or project equivalents, plus `notes validate`, `memory lint`, `context validate` when touched). Never commit or deliver on failing, assumed, or `INCONCLUSIVE` checks.
2. **Docs & index** — update `MEMORY.md`, Agent Notes, and `.ai-workflow/index/navigation.json` (`context refresh --render-only --write` + `context validate --all`) only when affected by the change.
3. **Stage precisely** — stage only the exact authorized paths for the unit; leave unrelated staged, unstaged, or untracked files untouched.
4. **Commit message** — draft a Conventional Commit message via `$git-message` and commit in the active worktree.
5. **Merge & report** — merge/deliver only after empirical verification (no unproved assumptions) and return the four-field report (`Status`, `Summary`, `Evidence`, `Open items`).

## Authority

Defer to `.ai-workflow/AGENTS.md` and `MEMORY.md`. Adds no gate, role, review axis, artifact or status value.
