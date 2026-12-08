---
name: planning
description: Freeze a reviewed spec.md and plan.md for a new or ambiguous feature; small fixes are implemented directly.
---

# Planning

## When to use

Planning is only for a Planned change. A new feature or user-visible capability is always Planned, even when its scope looks small or has one observable outcome; unclear or contested requirements, more than one materially different design, and a change to a public interface, persistent format, cross-module or cross-stack behavior, migration, compatibility or the project contract also require it. A Direct change is a bounded adjustment to existing behavior or defect fix with clear intent and one observable outcome that adds no new user-visible capability; it is implemented directly without Planning or the dual-axis review, and must not enter Planning; it creates no `spec.md`, `plan.md` or task file. A Mechanical change is a typo, copy, comment, formatting or test-only adjustment with no observable behavior change; it is implemented directly and runs only the narrowest relevant check. Never use Planning to restate a request whose scope is already settled. Ask the user only when the request cannot be classified.

## Outcome

Turn an idea into an explicitly confirmed, independently reviewable `spec.md` and `plan.md`. Use only the current host's native skill and native sub-agents. Do not invoke a coding workflow, an external orchestrator, or provider APIs.

## Required inputs

- Project root and current product context.
- The user's goal or problem statement.
- Existing constraints supplied by the user or exact paths returned by File Explorer.
- A proposed English slug; normalize it to `YYYYMMDD-english-slug` only after scope is stable.

If the project root or goal is missing, ask for that information before drafting.

## Navigation-first context

Before repository context work, directly read `.ai-workflow/AGENTS.md` and `MEMORY.md`; an absent `MEMORY.md` is a legal state. Use the navigation catalog when locating an affected feature. Read `.ai-workflow/index/navigation.json` or its `.ai-workflow/index/navigation.md` catalog only for a needed bounded entry, an authorized index investigation, or a locator fallback.

For a known feature run `ai-workflow context locate --project <absolute-project-root> --feature <id> --verify`, then read only its exact `read_order`. The root argument is the normalized project directory path, never its directory name. Do not search. For `missing_index`, `miss`, `stale`, `invalid` or `ambiguous`, request File Explorer with the original goal, status/reason and authorized module roots.

Each task's `read_scope` is `.ai-workflow/AGENTS.md` and `MEMORY.md` plus exact locator paths and exact bounded paths for relevant notes/governance; include navigation JSON only when the task genuinely needs a bounded entry or an authorized index maintenance. It must not contain `src/`, `tests/` or the project root, and an old task scope that contains navigation JSON remains valid reading authorization.

## Work-boundary synchronization

At skill session start, invoke exactly once for the actual project root:
`ai-workflow sync-hook --host <current-host> --phase --project <actual-root>`.
Follow `decision`, not the exit code: `deny` or a `conflict`/`failed` `report.status` stops the phase, and `skip` means no adoption.
Later steps, phases and native host events reuse that root's stored result with no source request; a missing, corrupt or unreadable check allows with visible no-freshness context.
A proceeding result with non-empty `created` or `updated` requires one scoped local maintenance commit of exactly those reported managed paths by the `git-operator` sub-agent (Git Operator) before ordinary work; it is the planning session's only permitted Git dispatch, and planning artifacts and task files are never committed. Stage only the reported managed paths, preserve every unrelated staged, unstaged or untracked change, and never include planning artifacts, task files or product edits. A `skip`, an empty `created` and `updated` set, or a non-proceeding `deny`, `conflict` or `failed` result produces no commit, no empty commit and no Git dispatch. A blocked or failed maintenance commit stops the phase with a bounded support request, and ordinary work does not continue; this maintenance commit is not an implementation commit, reviewed range or integration authorization.
After a safe patch changes the contract or owned workflow rules, re-read `.ai-workflow/AGENTS.md` before ordinary work; frozen `spec.md`, `plan.md` and task files are never synchronization input, and contradictory new authority stops the phase with a bounded support request, never a broader frozen scope.

## Workspace planning

When the project root declares submodules in its `.gitmodules` file, treat that root as a workspace root. Detect participation from that declaration only; never infer it from directory layout, nested checkouts or a scan.

A workspace plan names the participating repositories and their dependency order. Confirm both as clarification questions, each in the numbered clarification prompt format: which declared repositories participate in this change, and which participating repository depends on which other participant. Fix the dependency order before drafting, because it sets the repository delivery order.

Read each child's context through that child's own root: that repository's `own project contract` (`.ai-workflow/AGENTS.md`) and its `MEMORY.md`, plus navigation through that repository's root only for an authorized lookup or a needed bounded entry. Never substitute the workspace root's contract for a child's; each participating repository's own project contract governs that repository.

Freeze `workspace_repos` and the `per-repository delivery boundary` using the mandatory plan template below. Its Workspace repositories and Workspace finalization sections define repository fields, root-prefix delivery, schedule constraints, cross-repository evidence and finalization authority; preserve those constraints in the plan.

The workflow `stops before freezing` when a participating child `is not an initialized ai-workflow project` (missing `.ai-workflow/AGENTS.md`). Report the offending child and, after the user explicitly authorizes setup, give its actual recovery: a child that never adopted ai-workflow uses ordinary `ai-workflow init <child>`, while an existing adoption whose `.ai-workflow/` directory, `MEMORY.md` and both navigation files exist uses `ai-workflow init <child> --upgrade`; missing prerequisites return an exact-path support request without overwriting local data. Never freeze a workspace plan whose participating child is uninitialized.

Planning `schedules each repository's note` and `MEMORY.md` work `in that repository`, through its own notes and memory. Planning never distributes or writes a slice; the Completion checklist owns the split and session handoff and automatically invokes the `plan-to-tasks` preparation procedure for a child-participating workspace plan after the frozen pair passes `plan validate`.

## Problem framing and impact

Before the clarification loop, record the stated request, the underlying outcome and whether the request is the outcome, a means or a symptom, with the evidence for that classification. The frame is required in `spec.md` and `plan.md`.

When the request may not be the highest-leverage problem, raise at most one bounded premise challenge that names the more valuable outcome and its consequence. The challenge is explicitly non-blocking: it never blocks progress, and a declined or non-adopted challenge continues the original request without a repeated ask, a new condition or a silent scope change.

Record the direct and second-order impact with the evidence for each entry. The impact record covers affected modules and callers, user-visible behavior, compatibility, operational and maintenance cost, and reversibility. A cross-module, public-interface or migration change requires the full impact table in `plan.md`; a bounded planned change may state the same impact proportionally, in one line per surface or one bounded sentence, and still names each direct and second-order effect with its evidence.

Record the leading approach, the strongest objection and the evidence that answers the objection or the alternative that survives it. Record every materially different alternative considered and why it was declined. When no materially different alternative exists, state `No material alternative` explicitly and never invent a nominal alternative to fill the section.

## Clarification loop

Ask the highest-priority clarifying question per turn: choose the unanswered inventory item whose ambiguity changes the most downstream work. Evaluate measurable goals, non-goals, actors and primary/alternate scenarios, functional requirements, AC/evidence, compatibility/performance/privacy/platform constraints, invalid inputs/failures/cancellation/recovery, validation layers and RED criteria.

Apply a business-relevance gate before asking any question:

- Ask only about an ambiguity that can change the product goal, actor or permission, core user workflow, domain rule or data meaning, externally observable acceptance behavior, or a user-mandated compatibility, privacy, performance or failure constraint.
- Do not ask about naming, wording, formatting, file locations, internal API shape, framework or library choice, code organization, test style, or routine UI details unless the user explicitly constrained them or the choice changes core business behavior.
- Resolve low-impact and implementation-level choices yourself using the repository's conventions and the simplest reasonable default. Record material assumptions in the working inventory instead of turning them into questions.
- Do not present options merely to outsource an engineering decision. Present options only when the alternatives represent materially different business outcomes or user-visible behavior, and explain the trade-off for each.
- For every candidate question, first check: "Can this be decided from the user's goal, repository context or normal engineering judgment?" and "Would another answer change core business behavior or acceptance evidence?" If the answer is no, decide it and continue.
- If no unanswered ambiguity passes this gate, stop asking questions and show the complete confirmation preview.

Format every clarification prompt as a numbered requirement question. Start each question with `问题 N：` (for example, `问题 1：...`, then `问题 2：...`) and increase N monotonically across the entire clarification loop, including across turns; never reset or reuse a question number. Number its options `1、2、3、4` in display order. Every option must include a short explanation of its consequences or trade-offs. Mark the recommended option prominently (for example, `**推荐：1、...**`) and explain why it is recommended. Never present an unexplained or unnumbered option.

Do not bundle unrelated questions. Reflect the answer into the working inventory and surface contradictions immediately.

## Requirement quality checklist

Before requesting confirmation, assemble the complete goals, non-goals, REQ/AC inventory, scenarios, constraints, error boundaries and verification matrix. Verify that:

- each requirement and AC has one stable, continuous `REQ-###` or `AC-###` identifier; each REQ maps to at least one AC and every AC names observable behavior;
- behavior uses Given/When/Then where sequence or state matters;
- errors include boundary values and at least one counterexample;
- non-goals prevent likely scope expansion;
- verification identifies unit, integration, behavior, smoke or manual evidence;
- compatibility and rollback expectations are explicit;
- no implementation choice is disguised as a requirement unless the user mandated it.

## Step granularity

- Split by cohesive, independently verifiable outcomes, not by file, layer or mechanical edit; keep tightly related behavior and its tests in one step.
- Order steps by dependency and priority so upstream, higher-priority outcomes land first and the critical path stays short.
- Never over-decompose: every step adds a delegation, a verification and a commit, so merge work that shares one outcome, one responsible role and one validation command into one step.

## Downstream verification step

Parallel implementation steps that share a cross-task integration boundary require a downstream `test` verification step in the same plan, because no single implementation step can prove that shared boundary alone. That step must declare exact integration-test write paths in its frozen write inventory, and it must prove the shared boundary instead of restating unit behavior. A parallel set without a cross-task integration boundary defines no verification step and never invents one. The verification step's inventory lists only exact integration-test paths and the fixtures those tests require; it never includes product source because that step changes no product behavior.

## Write-scope completeness

Before the confirmation preview, build one complete write inventory for every step from exact repository evidence. A step's write scope enumerates every exact repository path the step creates, modifies, deletes or renames; a directory, wildcard, glob, unresolved placeholder or vague "related files" entry is not a write scope and is never allowed.

The inventory includes every affected path in these categories, even when the step does not mention the file explicitly:

- production source and configuration;
- export barrels, module indexes, route or page registries and dependency-injection or other registration wiring that must admit the change;
- behavior tests, fixtures and snapshots, including existing tests whose expectations the behavior change invalidates;
- schemas, migrations and tracked generated sources or outputs, plus the command that regenerates a tracked output;
- documentation, navigation JSON and catalog, `MEMORY.md`, and every side of each note triplet whose supersession the plan assesses;
- both endpoints of every rename and the exact path of every deletion.

Resolve each existing path through `ai-workflow context locate --project <absolute-project-root> --feature <id> --verify` or File Explorer exact-path evidence; never guess a path. Mark each created path as new. Verify that every validation command's created, modified or regenerated files appear in the inventory and that no intentionally untouched file is listed. A required path discovered after freezing is a planning defect. A supporting exact path may receive the coding skill's recorded in-run amendment; a material path needs a bounded user decision or planning repair, and execution never edits outside the frozen or amended scope. A step that fails this audit is not ready for the confirmation preview.

Within one frozen plan, each exact write path has exactly one owning step that declares it as its primary write, and no other step declares the same path. A step that needs a change in a path owned by another step declares a dependency on that owner and never lists the path itself. A shared write path that two steps both declare is a plan defect: the step set is not frozen until one owner remains and every other step depends on it.

## Confirmation gate

Show that complete inventory in one preview and ask for explicit approval. Until approval:

- do not create the plan directory;
- do not write or overwrite `spec.md` or `plan.md`;
- do not freeze a digest;
- do not create task or workflow files.

Material user changes invalidate the preview and require a new complete preview.

## Document contract

The six-file deliverable lives at `.ai-workflow/plans/<YYYYMMDD-english-slug>/`:

- `spec.md` + `spec.zh.md` + `spec.i18n.yaml`: goal, non-goals, scenarios, continuous REQ/AC, Given/When/Then evidence, RED criteria, boundary counterexamples and validation layers.
- `plan.md` + `plan.zh.md` + `plan.i18n.yaml`: every REQ/AC mapping, implementation order, exact read paths and complete exact file write inventories, checks, compatibility, rollback and responsible native role.

Each document is a complete bilingual triplet. Only English carries YAML frontmatter (`plan_id`, `status: frozen`, `created_at`, nullable `supersedes`, `requirement_count`, `acceptance_criteria_count`, `digest`) and supplies machine REQ/AC IDs, counts and digests. The Chinese `.zh.md` has no frontmatter and mirrors the English headings, structure, tables, lists and link targets with only prose differing; the `.i18n.yaml` is a consistency record, never a third prose side.

Before drafting, read [the specification template](references/spec.md), [the implementation plan template](references/plan.md) and [the frozen-plan digest protocol](references/digest.md). Preserve their contracts; replace illustrative content with approved requirements and repository-specific evidence. A changed frozen requirement creates a new plan ID; never edit a frozen plan in place.

## Draft and review workflow

Draft, review and repair happen before final approval; freezing happens only after it.

1. Draft both documents in memory with all sides defined above. You must not write drafts, snapshots or other planning artifacts to a system temporary directory or any path outside the plan directory. The primary reads existing `MEMORY.md` directly while drafting and never dispatches a routine Standards Review.
2. Run one full Spec Review before presenting the final confirmation preview, with exactly one dispatch. This is a document review of the plain draft spec and plan only: the in-memory drafts have no implementation range and require no commit, there is no fictional commit, and the reviewer must never demand a commit, file path or line that does not exist. The reviewer receives only the draft documents and their requirement references without drafting rationale, earlier verdicts or conversation history, and cites the draft document and REQ/AC rather than a commit, file or line. On Antigravity, verify that the project root is inside the mounted workspace and `spec-review` is available before calling `invoke_subagent` with `Workspace: "inherit"`; pass the absolute `.ai-workflow/AGENTS.md` path for the reviewer to read via `read_file` instead of inlining the contract body alongside the drafts (preventing host message truncation), never send concurrent multi-part `send_message` bursts, and kill the finished review session via `manage_subagents`.
3. The primary automatically repairs every in-scope finding within the settled intent, without asking which findings to fix. Apply the project contract's budget of at most two repair/recheck cycles. Each independent targeted recheck receives only affected document and requirement references plus the previous and repaired in-memory drafts, no earlier findings or "fixed" explanation, and never starts a second full review. Compare the draft versions to distinguish an existing gap from a repair-induced gap; the primary maps closure to its original findings. A second cycle requires a concrete correction and new defect evidence or demonstrable closure progress; no progress, unavailable required material or an exhausted budget with unresolved blockers stops freezing. A material user change after review invalidates this reviewed draft: stop its freeze and establish a new planning boundary and Plan ID instead of reusing stale review evidence or reviewing the same boundary again.
4. Only after the draft review and any in-scope repair or targeted recheck are accepted, re-run the write-scope audit against the repaired drafts, show the complete final inventory in one preview and obtain explicit approval.

After approval:

5. Materialize `spec.md` and `plan.md` directly in `.ai-workflow/plans/<planId>/`; if SHA-256 calculation requires filesystem input, re-read them there for the digest and update or replace those same files there before freezing. Finalize both language sides, set each English `digest: ""`, calculate and fill it using the mandatory digest protocol, and write all six frozen files atomically in the plan directory. A missing `.zh.md` or `.i18n.yaml` is an incomplete triplet; never freeze either English document without both companions.
6. Re-read all six files; verify shared plan ID, counts, frozen status and content digests.
7. Record the pair with `ai-workflow plan pairing --plan <directory> --write spec plan`, then run `ai-workflow plan validate --plan <directory>`. This is a hard completion gate: repair missing companions, wrong switchers, structure mismatches or stale digests, re-record and revalidate until it passes. No completion or Plan-to-tasks/Coding handoff while any triplet is incomplete.
8. Before freezing, run `ai-workflow plan lint --plan <directory>` over the frozen pair and resolve every reported shared write path or form warning in scope; the lint is advisory, a clean report never substitutes for `plan validate`, and a shared-path warning that survives leaves the step set not ready to freeze.

The planning primary owns writes; Spec Review is read-only. Planning artifacts are gitignored local, untracked files. Apart from the scoped phase-start maintenance commit of reported managed paths, planning dispatches no Git operation and never stages or commits planning artifacts, frozen documents or review material.

## Agent Notes

Route note format, lifecycle, supersession and archive governance through `.ai-workflow/notes/README.md`, reached via `.ai-workflow/notes/AGENTS.md`.

Schedule note work when the change lands a lasting decision whose rationale code, tests and existing documentation cannot adequately explain; then the `plan.md` must contain an explicit step that adds or updates the relevant note, and the plan must align `MEMORY.md` with that note in the same change. Local, mechanical, UI, copy and formatting changes without such lasting rationale are exempt.

When the change adds a note or changes a recorded decision, `plan.md` must list the exact existing triplets and active inbound-link paths whose supersession is assessed, and its write scope must include those exact paths for the affected disposition. Never schedule a repository-wide audit or defer a known match to later cleanup.

## Completion checklist

- The user approved the final full inventory, including any repaired review findings.
- Every step carries the complete exact write inventory required by `## Write-scope completeness`.
- Note scheduling and supersession follow `## Agent Notes` above.
- The six-file contract and single-review workflow are complete: shared plan ID/counts, mirrored structure, matching English digests, recorded pairs and passing `ai-workflow plan validate --plan <directory>`.
- Planning ends at the frozen plan and never starts implementation: report the absolute project or workspace root, the frozen plan directory and the `plan validate` result, then route by `workspace_repos`.
  - A plan declaring at least one non-root participating repository must be split by plan-to-tasks before implementation. Immediately after the frozen pair passes `ai-workflow plan validate --plan <directory>`, the Completion checklist automatically invokes the `plan-to-tasks` preparation procedure in this session with the absolute frozen plan directory: show the complete approval preview, obtain explicit approval, write the task triplets and their pair records, `tasks/execution-order.yaml` and `workspace.yaml`, pass the final `ai-workflow plan validate --plan <directory>`, then run `ai-workflow workspace distribute --plan <directory>` for every participating repository and require `ai-workflow workspace status --plan <directory>` to report valid with every participating slice present. The task set is frozen only after that full distribution; report each participant's name, path, `depends_on` and slice state and the frozen delivery order, then tell the user to start a new session at <workspace-root> and invoke the coding skill with the absolute frozen plan directory to implement the frozen plan.
  - A declined approval or a refused or incomplete distribution creates no tasks, slices, distribution or implementation prompt: report the exact result, keep the written artifacts repairable, state that the task set is not frozen, and give no implementation prompt.
  - An ordinary plan or a root-only workspace plan whose `workspace_repos` declares only the reserved workspace root entry may be implemented unsplit: tell the user to start a new session and invoke the coding skill to implement it.
  - Provide a concise copyable prompt in a text fence, written in the user's language and naming the actual absolute project or workspace root and frozen plan directory with no illustrative placeholders; for a child-participating workspace plan, for example:
    ```text
    Start a new session at <workspace-root> and invoke the coding skill with the absolute frozen plan directory <absolute plan directory> to implement the frozen plan.
    ```
- Apart from the chained task artifacts and slices that the `plan-to-tasks` preparation procedure writes for a child-participating workspace plan and the scoped phase-start maintenance commit of reported managed paths, the planning session created no task, slice, worktree, implementation record, workflow, run, code file or implementation commit.
