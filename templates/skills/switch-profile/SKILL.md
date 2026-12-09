---
name: switch-profile
description: Switch the active ai-workflow profile in config.yaml and refresh managed shared host installations. Use when switching the active profile.
---

# Switch Profile

## Outcome

Activate one existing profile and use the local, self-contained `ai-workflow` CLI to record `active_profile` and refresh managed installations for hosts already managed by ai-workflow. Return the CLI's activation report; do not invoke an external orchestrator or provider API.

## Workflow

1. Obtain the exact profile name from the request. Profile files live at `~/.config/ai-workflow/profiles/<name>.yaml`.
2. Locate the binary's backing checkout, e.g. `grep -o '[^" ]*/dist/cli.js' "$(command -v ai-workflow)"` or `ls -l "$(pnpm root -g)/ai-workflow"`.
   If any file under `<checkout>/src` is newer than `<checkout>/dist/cli.js`, first run `pnpm --dir <checkout> build`. Abort the switch if the build fails.
3. Run `ai-workflow profile activate <name>` once. Use `--home <path>` only when the user explicitly targets another home directory or the surrounding test uses an isolated home.
4. Treat a zero exit status and parseable JSON output as success. The CLI records `active_profile` in `~/.config/ai-workflow/config.yaml`; do not hand-edit `config.yaml` or the install manifest directly.
5. Report `active_profile`, `hosts`, `installations`, and any returned `warnings` (each managed host receives the updated `scout`, `implementer`, and `reviewer` subagent definitions with the profile's model and reasoning effort settings).

If activation fails, return the CLI error and do not claim that the profile switched. Do not retry with a different profile or install additional hosts without the user's direction.
