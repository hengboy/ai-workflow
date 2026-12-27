import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const ROOT = process.cwd();
const SKILL_PATH = 'templates/skills/worker/SKILL.md';
const PLAN_PATH = 'templates/skills/worker/references/plan.md';
const SPLIT_PATH = 'templates/skills/worker/references/split.md';
const FEATURE_PATH = 'templates/skills/worker/references/feature.md';
const WORKSPACE_PATH = 'templates/skills/worker/references/workspace.md';
const REVIEW_PATH = 'templates/skills/worker/references/review.md';
const FINISH_PATH = 'templates/skills/worker/references/finish.md';
const OPENAI_YAML_PATH = 'templates/skills/worker/agents/openai.yaml';

const ALL_FILES = [
  SKILL_PATH,
  PLAN_PATH,
  SPLIT_PATH,
  FEATURE_PATH,
  WORKSPACE_PATH,
  REVIEW_PATH,
  FINISH_PATH,
  OPENAI_YAML_PATH,
] as const;

const MARKDOWN_FILES = [
  SKILL_PATH,
  PLAN_PATH,
  SPLIT_PATH,
  FEATURE_PATH,
  WORKSPACE_PATH,
  REVIEW_PATH,
  FINISH_PATH,
] as const;

async function readTemplate(relativePath: string): Promise<string> {
  return readFile(join(ROOT, relativePath), 'utf8');
}

describe('worker skill bundle content', () => {
  it('ships all eight non-empty worker bundle files', async () => {
    for (const file of ALL_FILES) {
      const content = await readTemplate(file);
      expect(content.trim().length, `${file} must be non-empty`).toBeGreaterThan(0);
    }
  });

  it('defers authority to .ai-workflow/AGENTS.md across all seven Markdown files', async () => {
    for (const file of MARKDOWN_FILES) {
      const content = await readTemplate(file);
      expect(content, `${file} must cite .ai-workflow/AGENTS.md`).toContain('.ai-workflow/AGENTS.md');
    }
  });

  it('declares SKILL.md frontmatter, authority deferral, resident rules, 6-routine route table, report shape and no-gate rule', async () => {
    const skill = await readTemplate(SKILL_PATH);
    expect(skill).toMatch(/^name:\s*worker$/m);
    expect(skill).toMatch(/^description:.*Use for \/worker/m);
    expect(skill).toContain('MEMORY.md');
    for (const routine of ['plan.md', 'split.md', 'feature.md', 'workspace.md', 'review.md', 'finish.md']) {
      expect(skill).toContain(`references/${routine}`);
    }
    expect(skill).toContain('Status');
    expect(skill).toContain('Summary');
    expect(skill).toContain('Evidence');
    expect(skill).toContain('Open items');
    expect(skill).toContain('adds no gate, role, review axis, artifact or status value');
  });

  it('declares the single-file plan artifact, six required sections, and no legacy six-file mode in plan.md', async () => {
    const plan = await readTemplate(PLAN_PATH);
    expect(plan).toContain('Single-file plan');
    expect(plan).toContain('.ai-workflow/plans/<YYYYMMDD-slug>/plan.md');
    expect(plan).toContain('Done predicate');
    expect(plan).toContain('Scope / Non-goals');
    expect(plan).toContain('Units');
    expect(plan).toContain('Harness');
    expect(plan).toContain('Risks');
    expect(plan).toContain('Spec traceability');
    expect(plan).toContain('R/AC IDs');
    expect(plan).toContain('R/AC → Unit → verification evidence');
    expect(plan).not.toMatch(/strict mode/i);
    expect(plan).not.toContain('spec.md');
    expect(plan).not.toContain('.zh.md');
    expect(plan).not.toContain('.i18n.yaml');
    expect(plan).not.toContain('freeze only');
  });

  it('keeps the shipped docs, project contract, split and feature routines free of legacy six-file mode references', async () => {
    const files = [
      'README.md',
      'templates/project/AGENTS.md',
      '.ai-workflow/AGENTS.md',
      SPLIT_PATH,
      FEATURE_PATH,
    ];
    for (const file of files) {
      const content = await readTemplate(file);
      expect(content, `${file} must not mention six-file/strict mode`).not.toMatch(/six-file|strict mode|strict bilingual/i);
    }
    expect(await readTemplate(SPLIT_PATH)).not.toContain('plan validate');
    expect(await readTemplate(FEATURE_PATH)).not.toContain('plan dispatch');
  });

  it('declares seven implementation steps, tiered subagent boundaries, and three core rules in feature.md', async () => {
    const feature = await readTemplate(FEATURE_PATH);
    expect(feature).toContain('## When to load');
    for (const step of ['Trace', 'Shape', 'Checkpoint', 'Delegate', 'Verify', 'Commit', 'Report']) {
      expect(feature).toContain(step);
    }
    expect(feature).toContain('`implementer`');
    expect(feature).toContain('`scout`');
    expect(feature).toMatch(/requirement\/acceptance\/UI excerpts/);
    expect(feature).toMatch(/mapped AC/);
    expect(feature).toMatch(/single owner|one owner/i);
    expect(feature).toMatch(/fresh subagent/i);
    expect(feature).toMatch(/root cause/i);
  });

  it('preserves workspace distribute/status/audit/checkpoint and submodule pinning commands in workspace.md', async () => {
    const workspace = await readTemplate(WORKSPACE_PATH);
    expect(workspace).toContain('workspace distribute');
    expect(workspace).toContain('workspace status');
    expect(workspace).toContain('workspace audit');
    expect(workspace).toContain('workspace checkpoint');
    expect(workspace).toContain('git update-index --cacheinfo 160000');
  });

  it('declares machine checklist, adversarial evidence triplet, reviewer dispatch rule, and three verdicts in review.md', async () => {
    const review = await readTemplate(REVIEW_PATH);
    expect(review).toMatch(/Machine checklist/i);
    expect(review).toMatch(/Spec conformance/i);
    expect(review).toMatch(/R\/AC/);
    expect(review).toMatch(/Adversarial/i);
    expect(review).toContain('`reviewer`');
    expect(review).toContain('VERIFIED');
    expect(review).toContain('NOT VERIFIED');
    expect(review).toContain('INCONCLUSIVE');
    expect(review).toContain('INCONCLUSIVE never counts as a pass');
  });

  it('bounds review and repair cycles and routes repeated same-module failures to re-shape, narrowing, or follow-up', async () => {
    const review = await readTemplate(REVIEW_PATH);
    const feature = await readTemplate(FEATURE_PATH);
    const plan = await readTemplate(PLAN_PATH);
    const finish = await readTemplate(FINISH_PATH);
    const reviewer = await readTemplate('templates/agents/reviewer.md');

    expect(review).toContain('Bounded re-review');
    expect(review).toContain('at most two automatic repair/re-review cycles');
    expect(review).toContain('Blocking =');
    expect(review).toContain('non-blocking');

    expect(feature).toContain('Scope freeze');
    expect(feature).toContain('Convergence');
    expect(feature).toContain('two same-module repair/re-review cycles');

    expect(plan).toContain('one falsifiable outcome for original repro');
    expect(plan).toContain('table/property matrix');
    expect(plan).toContain('follow-up/amendment destination');

    expect(reviewer).toContain('blocking only when');
    expect(reviewer).toContain('bounded re-review');
    expect(reviewer).toContain('`changes_requested` only for unresolved blocking defects');
    expect(reviewer).toContain('non-blocking suggestions');

    expect(finish).toContain('Non-blocking residuals stay in `Open items`');
  });

  it('declares required interface metadata in agents/openai.yaml', async () => {
    const yaml = await readTemplate(OPENAI_YAML_PATH);
    expect(yaml).toContain('interface:');
    expect(yaml).toContain('display_name:');
    expect(yaml).toContain('short_description:');
    expect(yaml).toContain('default_prompt:');
  });

  it('requires empirical completion proof and forbids assumption-based completion across worker routines and implementer', async () => {
    const skill = await readTemplate(SKILL_PATH);
    const feature = await readTemplate(FEATURE_PATH);
    const review = await readTemplate(REVIEW_PATH);
    const finish = await readTemplate(FINISH_PATH);
    const workspace = await readTemplate(WORKSPACE_PATH);
    const implementer = await readTemplate('templates/agents/implementer.md');

    expect(skill).toMatch(/empirically/i);
    expect(skill).toMatch(/never finish by assumption or guessing/i);
    expect(skill).toMatch(/unproved gaps block done/i);

    expect(feature).toMatch(/prove affected surfaces empirically/i);
    expect(feature).toMatch(/never assume or guess/i);
    expect(feature).toMatch(/blocking completion/i);

    expect(review).toMatch(/Every verdict.*VERIFIED.*requires/i);
    expect(review).toMatch(/never assume/i);

    expect(finish).toMatch(/failing, assumed, or `INCONCLUSIVE`/i);
    expect(finish).toMatch(/empirical verification/i);

    expect(workspace).toMatch(/`reviewed` with passing empirical `validation`/i);

    expect(implementer).toMatch(/Prove the unit empirically before reporting `done`/i);
    expect(implementer).toMatch(/Never report `done` by assumption/i);
    expect(implementer).toMatch(/if verification cannot run or is `INCONCLUSIVE`, report `blocked`/i);
  });

  it('enforces reachable subagent dispatch thresholds in SKILL.md and removes serial direct escape hatches in feature.md', async () => {
    const skill = await readTemplate(SKILL_PATH);
    const feature = await readTemplate(FEATURE_PATH);

    expect(skill).toMatch(/For any `Planned` change.*load `references\/feature\.md` before editing and dispatch fresh `implementer`/i);
    expect(skill).toContain('`scout`');
    expect(skill).toContain('`reviewer`');
    expect(skill).toMatch(/Feature.*Required before `Planned` or cross-module edits/i);
    expect(skill).toMatch(/single-module bounded `Direct` or `Mechanical`/i);

    expect(feature).toMatch(/Required before editing any `Planned` or cross-module change/i);
    expect(feature).toMatch(/single-module bounded `Direct`/i);
    expect(feature).toMatch(/never inline full files or bypass dispatch as serial/i);
    expect(feature).not.toMatch(/small serial/i);
  });
});
