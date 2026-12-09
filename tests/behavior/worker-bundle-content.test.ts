import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const ROOT = process.cwd();
const SKILL_PATH = 'templates/skills/worker/SKILL.md';
const PLAN_PATH = 'templates/skills/worker/references/plan.md';
const FEATURE_PATH = 'templates/skills/worker/references/feature.md';
const REVIEW_PATH = 'templates/skills/worker/references/review.md';
const OPENAI_YAML_PATH = 'templates/skills/worker/agents/openai.yaml';

const ALL_FILES = [SKILL_PATH, PLAN_PATH, FEATURE_PATH, REVIEW_PATH, OPENAI_YAML_PATH] as const;
const MARKDOWN_FILES = [SKILL_PATH, PLAN_PATH, FEATURE_PATH, REVIEW_PATH] as const;

async function readTemplate(relativePath: string): Promise<string> {
  return readFile(join(ROOT, relativePath), 'utf8');
}

describe('worker skill bundle content', () => {
  it('ships all five non-empty worker bundle files', async () => {
    for (const file of ALL_FILES) {
      const content = await readTemplate(file);
      expect(content.trim().length, `${file} must be non-empty`).toBeGreaterThan(0);
    }
  });

  it('defers authority to .ai-workflow/AGENTS.md across all four Markdown files', async () => {
    for (const file of MARKDOWN_FILES) {
      const content = await readTemplate(file);
      expect(content, `${file} must cite .ai-workflow/AGENTS.md`).toContain('.ai-workflow/AGENTS.md');
    }
  });

  it('declares SKILL.md frontmatter, authority deferral, resident rules, route table, report shape and no-gate rule', async () => {
    const skill = await readTemplate(SKILL_PATH);
    expect(skill).toMatch(/^name:\s*worker$/m);
    expect(skill).toMatch(/^description:.*Use for \/worker/m);
    expect(skill).toContain('MEMORY.md');
    expect(skill).toContain('references/plan.md');
    expect(skill).toContain('references/feature.md');
    expect(skill).toContain('references/review.md');
    expect(skill).toContain('Status');
    expect(skill).toContain('Summary');
    expect(skill).toContain('Evidence');
    expect(skill).toContain('Open items');
    expect(skill).toContain('adds no gate, role, review axis, artifact or status value');
  });

  it('declares single-file plan default, five required sections and three strict-mode triggers in plan.md', async () => {
    const plan = await readTemplate(PLAN_PATH);
    expect(plan).toMatch(/single-file/i);
    expect(plan).toContain('.ai-workflow/plans/<YYYYMMDD-slug>/plan.md');
    expect(plan).toContain('Done predicate');
    expect(plan).toContain('Scope / Non-goals');
    expect(plan).toContain('Units');
    expect(plan).toContain('Harness');
    expect(plan).toContain('Risks');
    expect(plan).toContain('.gitmodules');
    expect(plan).toMatch(/public interface|persistent format/i);
    expect(plan).toMatch(/migration/i);
  });

  it('declares seven implementation steps and three core rules in feature.md', async () => {
    const feature = await readTemplate(FEATURE_PATH);
    for (const step of ['Trace', 'Shape', 'Checkpoint', 'Delegate', 'Verify', 'Commit', 'Report']) {
      expect(feature).toContain(step);
    }
    expect(feature).toMatch(/single owner|one owner/i);
    expect(feature).toMatch(/fresh subagent/i);
    expect(feature).toMatch(/root cause/i);
  });

  it('declares machine checklist, adversarial evidence triplet and three verdicts in review.md', async () => {
    const review = await readTemplate(REVIEW_PATH);
    expect(review).toMatch(/Machine checklist/i);
    expect(review).toMatch(/Adversarial/i);
    expect(review).toContain('VERIFIED');
    expect(review).toContain('NOT VERIFIED');
    expect(review).toContain('INCONCLUSIVE');
    expect(review).toContain('INCONCLUSIVE never counts as a pass');
  });

  it('declares required interface metadata in agents/openai.yaml', async () => {
    const yaml = await readTemplate(OPENAI_YAML_PATH);
    expect(yaml).toContain('interface:');
    expect(yaml).toContain('display_name:');
    expect(yaml).toContain('short_description:');
    expect(yaml).toContain('default_prompt:');
  });
});
