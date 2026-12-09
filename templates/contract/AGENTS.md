# ai-workflow project loading

In an adopted project (containing `.ai-workflow/`), the host synchronization hook runs `ai-workflow sync-hook --host <current-host>` before ordinary project work; a workflow skill start runs `ai-workflow sync-hook --host <current-host> --phase --project <actual-root>`. Native events serve the stored check result without issuing source requests, exit 0 even on a deny, and never expose raw `allow`/`deny`/`skip` fields on Claude Code, Codex, or Antigravity stdin gates.

When `.ai-workflow/AGENTS.md` exists, explicitly read `.ai-workflow/AGENTS.md` and `MEMORY.md` (never assume recursive hidden-directory loading or inherited parent reads), then load at most one `/worker` stage playbook on demand. Read `.ai-workflow/index/navigation.json` only via `context locate` or authorized index maintenance.

If `.ai-workflow/` exists without `.ai-workflow/AGENTS.md`, report the missing contract and direct the user to `ai-workflow init <project-root> --upgrade` when prerequisites exist. If `.ai-workflow/` is absent, do not apply ai-workflow rules; initial adoption requires explicit user-authorized `ai-workflow init <project-root>`.
