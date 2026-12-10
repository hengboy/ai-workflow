# Worker Playbook: Workspace

## When to load

Load only when a frozen plan declares participating `.gitmodules` submodules (`workspace_repos`). Never preload for single-repo changes.

## Protocol

1. **Distribute** — run `ai-workflow workspace distribute --plan <dir>` to write self-contained slices into each participating submodule; verify `ai-workflow workspace status --plan <dir>` and `ai-workflow workspace audit --plan <dir>` report `valid: true` with no blockers before creating worktrees.
2. **Schedule** — follow the root `tasks/execution-order.yaml` and `workspace status` `execution` projection. Each active repository uses one run-owned worktree `<source-root>/.worktrees/<planId>` on branch `ai-workflow/<planId>`, verified with `--git-common-dir` and integrated via non-fast-forward delivery merge.
3. **Checkpoint** — update each repository's single `implementation.yaml` strictly through `ai-workflow workspace checkpoint --plan <dir> --repo <name>` (`start`, `task`, `reviewed` with passing empirical `validation`, `delivered`, `finalized`).
4. **Finalization** — after every participating child reports `completed` with a verified `delivery_commit` (`git cat-file -e <sha>^{commit}`), pin each affected submodule in the root worktree with `git update-index --cacheinfo 160000,<sha>,<path>` and stage only authorized pointer and root paths.

## Authority

Defer to `.ai-workflow/AGENTS.md` and `MEMORY.md`. Preserves all `workspace distribute/status/audit/checkpoint` and `execution *` protocols unchanged.
