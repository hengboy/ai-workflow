---
name: architecture-refactor
description: Converge a codebase on one authoritative implementation per concept through ranked, closed refactoring increments. Use for multi-increment architecture refactoring.
---

# Architecture refactor

## When to use

Use this skill for one multi-increment architecture program over an existing codebase: a target scope whose accumulated entropy the user wants removed, not a capability the user wants added.

Invoke it as `$architecture-refactor` with a program goal and a target scope. The primary orchestrator is the only executor of this program and the only dispatcher of its survey (`scout`), implementation (`implementer`) and review (`reviewer`) work.

This program is not a new feature request, not a direct change or a direct fix, and not a one-off review of an existing design. A new feature, a bounded defect fix and a one-off design review leave this skill and use their own existing path.

## Outcome

De-entropization: the target scope converges on one authoritative implementation per concept, deep modules behind narrow public interfaces, clear ownership of state and boundaries, and enforceable guards that keep the eliminated entropy class out.

## Required inputs

- The program goal, stated as the outcome the user wants the codebase to reach.
- The target scope, as exact paths or one exact module boundary.
- An optional run budget, stated as a positive integer number of delivered increments.
- The exact project contract path `.ai-workflow/AGENTS.md` and the exact `MEMORY.md` path.

A missing scope value stops the program before any survey with the exact path or scope named, and the program never widens discovery, scans the project root or guesses a boundary. A supplied run budget is validated under `## Autonomy and stops` before the survey starts.

## Ideal target state

Derive the ideal target state from the current real requirements before any repository survey, and record it before ranking work. For the target scope the target state names the authoritative implementation of each core concept, the module responsibilities and public interfaces, the ownership of state, the permitted dependency direction and the guards that keep the result.

A target state derived from an imagined future requirement, a framework fashion or a generic best-practice list is invalid, and the program states that explicitly instead of adopting it.

## Survey and evidence inventories

Survey through `ai-workflow context locate` and a read-only `scout` reconnaissance brief over the authorized target scope, and produce six evidence inventories. Every inventory entry carries exact paths as evidence, and no entry rests on a directory-level impression or an inferred boundary.

- the architecture map;
- the dependency graph;
- the state ownership map;
- the duplicate implementation inventory;
- the technology inventory;
- the standards deviation list.

The survey covers these twelve numbered governance domains:

1. UI components and the design system;
2. business logic and domain models;
3. API interfaces and data contracts;
4. state management and data flow;
5. data access and caching;
6. configuration and environment variables;
7. error handling and retry behavior;
8. logging and observability;
9. permissions and authentication;
10. naming, directory structure and module boundaries;
11. utility functions and shared infrastructure;
12. tests, build and the development toolchain.

## Candidate pool

Every candidate carries its evidence, its real callers, its deletion test result, its total complexity change, its blast radius, its change class and its dependencies. A candidate missing any one of those fields is not ranked.

The deletion test states what total complexity remains when the candidate deletes the concept entirely instead of restructuring it; a candidate that only relocates the same complexity fails the test and is rejected.

Rank the pool by total complexity reduction, largest reduction first, and break a tie by blast radius and change class so the smallest safe increment lands first.

Reject every candidate that adds an unjustified abstraction, moves a directory without semantic gain, targets a line count, merges semantically different concepts, speculates about absent scenarios or enforces an unadopted style preference. A rejected candidate stays rejected until new evidence changes its fields.

## Closed increment loop

Every increment closes inside one worktree and one change class:

1. Pin the current behavior with characterization tests or regression tests before the first edit.
2. Migrate every real caller to one canonical implementation.
3. Delete the superseded implementation in the same increment.
4. Never leave the new and the old systems coexisting in a delivered state.
5. Preserve a compatibility surface only when a real caller or a documented contract requires it, and record that reason with the increment.
6. Verify the result with the increment's declared checks and report the verdict.

An increment that adds an adapter beside an old adapter still in use is open, not closed, and the program never reports it as delivered.

## Delivery through the existing gates

Every increment runs inside the mandatory project-local coding worktree at `<project>/.worktrees/<name>` and never edits the project-root tree directly.

Record one logical increment per commit via the `/worker` `finish` playbook and `$git-message`, with the exact changed paths, the relevant checks and the increment's own rationale.

Run the independent review that the change class of the increment requires under the project contract, and treat the runtime checks, not a static review verdict, as the delivery gate.

When the existing type system, lint, tests or CI can express the eliminated class of entropy, add or extend an enforceable guard in the same increment, so the same defect class cannot return unnoticed. When no existing mechanism can express it, record that decision and add no machinery. A new tool, a new dependency, a new check command or a new CI job is a recorded decision with its rationale, never a silent addition.

## Program records

The program keeps three records in existing artifacts and creates no competing authoritative file.

- The progress record maps to the frozen plans and their plan directories, to the single `implementation.yaml` implementation record that each frozen plan owns, and to the execution telemetry that the existing execution commands own. A direct increment carries its progress in the current session report and its recorded decisions, because a direct change creates no implementation record and no new ledger.
- The architecture decision records map to Agent Notes under `.ai-workflow/notes/` and to `MEMORY.md` for the current standard, with navigation updated when a feature, public path or ownership boundary changes.
- The optimization task pool maps to the ranked candidate pool, recorded as exact candidate entries inside the existing plan or decision records rather than as a separate board or index.

Record every pending product decision, major architecture change and breaking migration visibly in those records. A pending decision never blocks an independent candidate, and the program continues with the candidates that do not depend on it. A candidate that changes a public interface, a stored format or a compatibility surface is a product change and needs a recorded user decision before any increment acts on it.

## Execution boundary

The primary orchestrator is the only executor of this skill and remains the only dispatcher; no nested dispatch happens from this program.

Run the program only in a project that already adopted ai-workflow through `.ai-workflow/AGENTS.md`. When the project is not adopted, stop with a bounded support request that names `ai-workflow init <root>` for a project without adoption or `ai-workflow init <root> --upgrade` for an existing adoption, and never initialize or upgrade the project from this skill.

Classify every increment under the project contract and state its change class in one line:

- a behavior-preserving structural increment that adds no new user-visible capability is a Direct change and runs in the current session;
- an increment that adds a new user-visible capability, a new public interface, a persistent-format or migration change, a cross-module behavior change or a compatibility change is a Planned change;
- a typo, copy, comment, formatting or test-only adjustment with no observable behavior change is a Mechanical change.

Route a Planned increment through the `/worker` `plan` playbook and its done predicate, and end that increment at the plan handoff before implementation. The Direct and Mechanical paths keep their existing implementation, check and commit rules unchanged.

Perform Git operations (inspection, worktree lifecycle, commits and integration) through the `/worker` `finish` playbook with exact authorized paths only, with no directory, wildcard or inferred path. This skill adds no new role, no new permission, no new contract rule, no new review axis, no new gate and no new command.

## Autonomy and stops

Never ask whether to continue between increments, and never present a continuation question as a substitute for work that the program can still perform.

The default run budget is three delivered increments. A supplied positive integer replaces that default. A budget of zero, a negative value or a non-integer value stops before the survey with the invalid value stated, and no survey or edit happens in that run.

After each delivered increment, continue with the next independent Direct increment in the current session while the budget allows.

Stop at the budget, at convergence when no candidate still reduces total complexity, at a pending-only remainder where every remaining candidate depends on a pending decision, at an unresolved blocker, or at a planning handoff with no independent Direct candidate left. Report the exact stop reason in every case.

When a required capability is unavailable on the current host, or a supplied source is unreadable or contradictory, stop before any edit with a bounded support request naming the missing capability or the exact source path.

## Program acceptance

Program acceptance holds only when these eight program acceptance conditions hold for the delivered scope:

1. Every core business concept has one authoritative implementation.
2. Every core module has a clear responsibility and public interface.
3. No unexplained parallel implementation of one semantic remains.
4. No unapproved circular dependency remains between core modules.
5. Business logic stays decoupled from UI, storage, framework and external services.
6. A new feature can be completed within clear module boundaries.
7. Key architecture rules have automated regression checks.
8. All existing behavior, data compatibility and external contracts are preserved.

Never pursue over-abstraction, a valueless directory move, fewer lines at the cost of readability or a formal merge of semantically different concepts. An increment that cannot preserve existing behavior, data compatibility or an external contract is a different change and needs its own decision.

## Final report

Return one final report with:

- the target state;
- each delivered increment with its commit and paths;
- the checks and the verdict for each increment;
- the recorded decisions;
- the ranked task pool;
- every pending decision;
- the residual entropy;
- the next candidates;
- any planning handoff;
- the exact stop reason;
- a bounded support request for a missing required capability or an unreadable or contradictory source, when one occurred.
