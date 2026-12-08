import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import { packagePath } from '../../src/utils/schema.js';

async function shipped(path: string): Promise<string> {
  return readFile(packagePath(path), 'utf8');
}

function flatten(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

describe('plan write-scope completeness', () => {
  it('requires planning to derive a complete exact per-step write inventory', async () => {
    const text = flatten(await shipped('templates/skills/planning/SKILL.md'));

    expect(text).toMatch(/## Write-scope completeness/);
    expect(text).toMatch(/creates?,? modifies?,? deletes? or renames?/i);
    for (const category of [
      'test',
      'fixture',
      'snapshot',
      'barrel',
      'registries',
      'schema',
      'migration',
      'generated',
      'documentation',
      'navigation',
      'MEMORY',
      'note triplet',
      'rename',
      'deletion',
    ]) {
      expect(text.toLowerCase(), `the planning write inventory names ${category}`).toContain(category.toLowerCase());
    }
    expect(text).toMatch(/never guess a path/i);
    expect(text).toMatch(/discovered after freezing is a planning defect/i);
    expect(text).toMatch(/supporting exact path/i);
    expect(text).toMatch(/recorded in-run amendment/i);
    expect(text).toMatch(/material path/i);
    expect(text).toMatch(/bounded user decision or planning repair/i);
    expect(text).toMatch(/never edits outside the frozen or amended scope/i);
  });

  it('forbids directory, wildcard, glob and placeholder write scopes', async () => {
    for (const path of [
      'templates/skills/planning/SKILL.md',
      'templates/skills/planning/references/plan.md',
      'templates/skills/plan-to-tasks/references/task.md',
    ]) {
      const text = flatten(await shipped(path));
      expect(text, `${path} rejects non-file write scopes`).toMatch(/directory[^.]{0,160}wildcard|wildcard[^.]{0,160}directory/i);
      expect(text, `${path} rejects globs`).toMatch(/glob/i);
      expect(text, `${path} rejects placeholders`).toMatch(/placeholder/i);
      expect(text.toLowerCase(), `${path} rejects related-file summaries`).toContain('related files');
    }
  });

  it('requires a pre-freeze write-scope audit in the plan template', async () => {
    const text = flatten(await shipped('templates/skills/planning/references/plan.md'));

    expect(text).toMatch(/## Write-scope audit/i);
    expect(text).toMatch(/complete exact file inventory|complete file inventory/i);
    expect(text).toMatch(/existing tests? whose expectations? (?:change|invalidates?)/i);
    expect(text).toMatch(/tracked generated (?:source|output)/i);
    expect(text).toMatch(/both endpoints of every rename/i);
    expect(text).toMatch(/every file a validation command/i);
    expect(text).toMatch(/not (?:frozen|ready)/i);
  });

  it('requires plan-to-tasks to derive task scopes only from the frozen plan inventory', async () => {
    const text = flatten(await shipped('templates/skills/plan-to-tasks/SKILL.md'));

    expect(text).toMatch(/union of task write scopes/i);
    expect(text).toMatch(/frozen plan write inventory|frozen plan's write inventory/i);
    expect(text).toMatch(/frozen-plan defect/i);
    expect(text).toMatch(/do not add a path absent from the frozen plan/i);
    expect(text).toMatch(/recorded in-run amendment for a supporting exact path/i);
    expect(text).toMatch(/material path stops before the edit/i);
    expect(text).toMatch(/bounded user decision or planning repair/i);
    expect(text).toMatch(/every plan write path is assigned/i);
    expect(text).toMatch(/no task adds a path the plan does not declare/i);
  });

  it('requires task documents to classify an out-of-scope path without adding it', async () => {
    const text = flatten(await shipped('templates/skills/plan-to-tasks/references/task.md'));

    expect(text).toMatch(/frozen plan write inventory/i);
    expect(text).toMatch(/no path absent from the frozen plan is added/i);
    expect(text).toMatch(/recorded in-run amendment for a supporting exact path/i);
    expect(text).toMatch(/material path stops before the edit/i);
    expect(text).toMatch(/bounded user decision or planning repair/i);
  });

  it('allows a recorded supporting amendment while material paths need a decision or repair', async () => {
    const coding = flatten(await shipped('templates/skills/coding/SKILL.md'));

    expect(coding).toMatch(/## Bounded scope amendment/i);
    expect(coding).toMatch(/before the first edit/i);
    expect(coding).toMatch(/supporting path/i);
    expect(coding).toMatch(/material path/i);
    expect(coding).toMatch(/no separate user approval/i);
    expect(coding).toMatch(/records? (?:it )?in (?:that unit's|the) commit body and the final report/i);
    expect(coding).toMatch(/review range/i);
    expect(coding).toMatch(/one exact path/i);
    expect(coding).toMatch(/repeated need for supporting amendments, or any material amendment, means the plan was materially incomplete/i);
    expect(coding).toMatch(/require planning repair before later units/i);
    expect(coding).toMatch(/never substitute a broader directory/i);
    expect(coding).toMatch(/never treat an omission as authorization/i);

    for (const role of ['backend', 'frontend', 'test']) {
      const text = flatten(await shipped(`templates/agents/${role}.md`));
      expect(text, `${role} reports the path before editing`).toMatch(/reported to the primary before any edit/i);
      expect(text, `${role} does not authorize itself`).toMatch(/only the primary may authorize a bounded supporting-path amendment/i);
      expect(text, `${role} never widens the scope`).toMatch(/never widens the scope itself/i);
    }
  });

  // REQ-002 / AC-004..AC-006: ownership is unique, and a later step depends on
  // the owner instead of listing a path it does not own.
  it('requires one owning step per exact write path and a dependency for another owner’s path', async () => {
    const surfaces = [
      ['planning skill', flatten(await shipped('templates/skills/planning/SKILL.md'))],
      ['plan reference', flatten(await shipped('templates/skills/planning/references/plan.md'))],
    ] as const;

    for (const [label, text] of surfaces) {
      expect(text, `${label} states the single-owner rule`).toMatch(
        /exactly one (?:owning step|owner)[^.]{0,140}(?:write path|primary write)|each exact write path[^.]{0,180}(?:exactly )?one[^.]{0,80}(?:owner|owning|step)/i,
      );
      expect(text, `${label} states that no other step declares the owned path`).toMatch(
        /no other step[^.]{0,140}(?:declar|list|writ)|(?:never|not)[^.]{0,120}two steps[^.]{0,120}(?:same|declare)/i,
      );
      expect(text, `${label} calls a shared path a plan defect`).toMatch(
        /shared[^.]{0,100}(?:write )?path[^.]{0,140}(?:plan defect|defect)|two steps[^.]{0,140}same[^.]{0,80}path[^.]{0,140}defect/i,
      );
      expect(text, `${label} requires a dependency, not a self-listed path`).toMatch(
        /declar\w+[^.]{0,120}dependenc\w+[^.]{0,160}(?:owner|owning step)[^.]{0,120}(?:never|not)[^.]{0,100}(?:list|writ)|needs?[^.]{0,120}(?:owner|owned by)[^.]{0,160}dependenc\w+/i,
      );
    }
  });

  // The lint invocation is the pre-freeze check on the frozen pair, not a
  // substitute for the existing plan validate and inventory assertions.
  it('requires plan lint over the frozen pair before freezing the task set', async () => {
    for (const path of [
      'templates/skills/planning/SKILL.md',
      'templates/skills/planning/references/plan.md',
      'templates/skills/plan-to-tasks/SKILL.md',
      'templates/skills/plan-to-tasks/references/execution-order.md',
    ]) {
      const text = flatten(await shipped(path));
      expect(text, `${path} names the plan lint invocation`).toMatch(/ai-workflow plan lint --plan <directory>/);
      expect(text, `${path} orders lint before freezing`).toMatch(
        /(?:before|prior to)[^.]{0,180}(?:freez|task set)[^.]{0,240}plan lint|plan lint[^.]{0,240}(?:before|prior to)[^.]{0,180}(?:freez|task set)/i,
      );
    }
  });
});
