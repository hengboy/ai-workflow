# Worker Routine: Finish

## Procedure

1. **Pre-commit checks** — run declared validation on changed scope (`pnpm check` or equivalents plus `notes validate`, `memory lint`, `context validate` when touched); never commit/deliver on failing, assumed, or `INCONCLUSIVE` checks.
2. **Docs & index** — update `MEMORY.md`, Agent Notes, and `.ai-workflow/index/navigation.json` (`context refresh --render-only --write` + `context validate --all`) when affected.
3. **Stage precisely** — stage only exact authorized paths; leave unrelated staged, unstaged, or untracked files untouched.
4. **Commit message** — draft a Conventional Commit via `$git-message` and commit in the active worktree.
5. **Merge & report** — merge/deliver only after empirical verification; return `Status`, `Summary`, `Evidence`, `Open items`. Non-blocking residuals stay in `Open items`; blockers after repair budget stop `blocked`.

## Authority

Defer to `.ai-workflow/AGENTS.md` and `MEMORY.md`. Adds no gate, role, review axis, artifact or status value.
