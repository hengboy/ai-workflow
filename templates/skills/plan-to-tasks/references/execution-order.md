# Execution order

`tasks/execution-order.yaml` is the frozen schedule a split plan writes after the task triplets and their pair records. It is the only scheduling authority for a split plan: coding reads it in file order and never recomputes phases from `depends_on`.

## Schedule shape

```yaml
plan_id: 20260925-example
phases:
  - parallel:
      - task-001-first
      - task-002-second
  - parallel:
      - task-003-third
```

`plan_id` is the frozen plan id as a string. `phases` is a non-empty ordered list, and each `- parallel:` entry holds a non-empty list of `task-…` IDs. Every scheduled id exists and appears exactly once across the file.

## Derivation rule

- A task's phase is one greater than the latest phase of its dependencies, and tasks at the same depth form one parallel group.
- The critical path is the longest dependency chain through the graph.
- Every dependency appears in a strictly earlier phase. No parallel tasks have unknown or overlapping normalized write-scope paths: a shared path and a directory containing another task's file both collide. Force overlapping writes into dependency order; workspace comparison is repository-local as defined below.

Coding keeps Git commits serial: after a phase is verified, each task's write scope is committed through Git Operator one commit at a time.

## Downstream verification tasks

A downstream `surface: test` integration verification task names the upstream parallel implementation tasks in `depends_on`, so derivation places it in a strictly later phase than every task it verifies. Its `write_scope` holds only frozen plan test paths, and a task that verifies a shared boundary edits no product code. Its `test_commands` prove the cross-task integration boundary rather than one task's internal behavior.

The verification task is scheduled like every other task: its own phase comes only from its derived depth, and it adds no extra phase, no review trigger and no gate. Single worktree and serial task commits stay unchanged.

## Finalization coverage

The schedule stays `task-only`: root finalization coverage is not a task phase, so `finalization` criteria never appear in `phases` and never add phases or parallel tasks. Reserved root-entry tasks are scheduled normally; finalization-only coverage stays outside the task DAG.

## Validation

`ai-workflow plan validate --plan <directory>` validates the schedule whenever the plan directory contains task documents. A missing or invalid order fails validation and blocks the split: report the named defect instead of writing a schedule that does not match the approved preview. Before the task set is frozen, run `ai-workflow plan lint --plan <directory>` over the frozen pair; it reports a shared write path or a schedule form defect as an advisory warning and never replaces `ai-workflow plan validate`.

## No bilingual sibling

The schedule has no .zh.md or .i18n.yaml sibling. It is machine-readable like `implementation.yaml`; never create, pair or require a translated counterpart.

## Example

A plan whose three tasks form a single dependency chain produces three one-task phases, while independent tasks with disjoint write scopes collapse into one parallel phase.

## Workspace repositories

For a workspace plan, `workspace.yaml` splits the schedule by repository. Plan-to-tasks `derives each repository's phases from the declared order`, preserving the `repository-internal task DAG`: task `depends_on` names only tasks in that repository. A repository follows every repository it `depends_on`; its `repository phases` use that `repository's task DAG`. The critical path is the longest chain across the repository order and the task DAGs.

Within one repository, same-phase scope comparison uses each task's repository-relative scopes, so equal write-scope paths `inside one repository` still collide and must be `disjoint`. Because scopes are repository-relative, equal repository-relative paths in different repositories are disjoint and may share a phase.

The strictly-after rule holds at repository granularity: every task of a repository is scheduled `strictly after every task of the repositories it depends on`, so a dependent repository never starts in the same phase as any task of its dependencies.

The reserved `workspace` root has empty `depends_on`; root tasks form the delivery prefix for children depending on it. Later pointer finalization is a separate gate, never another task DAG. Preserve exact-once task coverage, strictly earlier dependencies and disjoint same-repository parallel writes across the whole schedule.

A plan without `workspace_repos` uses the single-repository schedule above unchanged.
