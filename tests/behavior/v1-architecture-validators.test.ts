import { describe, expect, it } from 'vitest';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { parse } from 'yaml';
import { initializeProject } from '../../src/install/index.js';
import { computeContextBudget } from '../../src/ops/context-budget.js';
import { lintSkills } from '../../src/ops/skill-lint.js';
import { lintMemory } from '../../src/ops/memory-lint.js';
import { validateNotes } from '../../src/notes/validate.js';
import { exists } from '../../src/utils/fs.js';
import { packagePath } from '../../src/utils/schema.js';
import { temporary } from '../helpers.js';

const ROOT = process.cwd();
const BUDGET_FILES: ReadonlyArray<readonly [string, string]> = [
  ['templates/project/AGENTS.md', '.ai-workflow/AGENTS.md'],
  ['MEMORY.md', 'MEMORY.md'],
  ['templates/skills/worker/SKILL.md', 'templates/skills/worker/SKILL.md'],
  ['templates/skills/worker/references/plan.md', 'templates/skills/worker/references/plan.md'],
  ['templates/skills/worker/references/split.md', 'templates/skills/worker/references/split.md'],
  ['templates/skills/worker/references/feature.md', 'templates/skills/worker/references/feature.md'],
  ['templates/skills/worker/references/workspace.md', 'templates/skills/worker/references/workspace.md'],
  ['templates/skills/worker/references/review.md', 'templates/skills/worker/references/review.md'],
  ['templates/skills/worker/references/finish.md', 'templates/skills/worker/references/finish.md'],
];
const EXPECTED_SKILLS = [
  'agent-text-audit',
  'architecture-refactor',
  'deep-research',
  'git-message',
  'setup-ai-workflow',
  'switch-profile',
  'sync-ai-workflow',
  'worker',
];

describe('v1.0 architecture invariants and machine validators', () => {
  it('enforces context budget targets: resident <= 2,000 and primary <= 10,000 code points', async () => {
    const temp = await temporary('ai-workflow-v1-budget-');
    try {
      for (const [source, target] of BUDGET_FILES) {
        const destination = join(temp, target);
        await mkdir(dirname(destination), { recursive: true });
        await writeFile(destination, await readFile(join(ROOT, source), 'utf8'));
      }
      const budget = await computeContextBudget(temp);
      const resident = budget.groups.find((group) => group.id === 'resident');
      const primary = budget.groups.find((group) => group.id === 'primary');

      expect(resident).toBeDefined();
      expect(primary).toBeDefined();
      expect(resident!.code_points).toBeLessThanOrEqual(2_000);
      expect(primary!.code_points).toBeLessThanOrEqual(10_000);
    } finally {
      await rm(temp, { recursive: true, force: true });
    }
  });

  it('initializes .ai-workflow/AGENTS.md byte-identically from templates/project/AGENTS.md and ships only the three tiered subagent templates', async () => {
    const templateContract = await readFile(join(ROOT, 'templates/project/AGENTS.md'), 'utf8');
    const temp = await temporary('ai-workflow-v1-init-');
    try {
      await mkdir(join(temp, 'src'), { recursive: true });
      await writeFile(join(temp, 'src/index.ts'), 'export const ready = true;\n');
      await initializeProject(temp);
      const initializedContract = await readFile(join(temp, '.ai-workflow/AGENTS.md'), 'utf8');
      expect(initializedContract).toBe(templateContract);
    } finally {
      await rm(temp, { recursive: true, force: true });
    }

    const agents = (await readdir(join(ROOT, 'templates/agents'))).sort();
    expect(agents).toEqual(['implementer.md', 'reviewer.md', 'scout.md']);
    for (const retired of ['backend.md', 'documentation-maintainer.md', 'file-explorer.md', 'frontend.md', 'git-operator.md', 'researcher.md', 'spec-review.md', 'standards-review.md', 'test.md']) {
      expect(await exists(join(ROOT, 'templates/agents', retired))).toBe(false);
    }
    expect(await exists(join(ROOT, 'templates/skills/planning'))).toBe(false);
    expect(await exists(join(ROOT, 'templates/skills/plan-to-tasks'))).toBe(false);
    expect(await exists(join(ROOT, 'templates/skills/coding'))).toBe(false);
  });

  it('ships exactly the v1.0 skill catalog with valid metadata and zero skill-lint warnings', async () => {
    const skillRoot = packagePath('templates', 'skills');
    const skills = (await readdir(skillRoot, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();

    expect(skills).toEqual(EXPECTED_SKILLS);
    for (const skill of skills) {
      const metadata = parse(await readFile(join(skillRoot, skill, 'agents', 'openai.yaml'), 'utf8')) as {
        interface?: { display_name?: string; short_description?: string; default_prompt?: string };
      };
      expect(metadata.interface?.display_name).toBeTruthy();
      expect(metadata.interface?.short_description?.length).toBeGreaterThanOrEqual(25);
      expect(metadata.interface?.short_description?.length).toBeLessThanOrEqual(64);
      expect(metadata.interface?.default_prompt).toContain(`$${skill}`);
    }

    const lint = await lintSkills(ROOT);
    expect(lint.valid).toBe(true);
    expect(lint.warnings).toEqual([]);
  });

  it('preserves the five synchronization allowlist targets in src/sync/artifacts.ts', async () => {
    const artifacts = await readFile(join(ROOT, 'src/sync/artifacts.ts'), 'utf8');
    const pairs: ReadonlyArray<readonly [string, string]> = [
      ['templates/project/AGENTS.md', '.ai-workflow/AGENTS.md'],
      ['templates/project/notes/AGENTS.md', '.ai-workflow/notes/AGENTS.md'],
      ['templates/project/notes/README.md', '.ai-workflow/notes/README.md'],
      ['templates/project/notes/implemented/AGENTS.md', '.ai-workflow/notes/implemented/AGENTS.md'],
      ['templates/project/notes/archived/AGENTS.md', '.ai-workflow/notes/archived/AGENTS.md'],
    ];
    for (const [source, target] of pairs) {
      expect(artifacts).toContain(`source: '${source}'`);
      expect(artifacts).toContain(`target: '${target}'`);
    }
  });

  it('passes memory lint on the repository and notes validation on a freshly initialized project', async () => {
    const memory = await lintMemory(ROOT);
    expect(memory.valid).toBe(true);
    expect(memory.warnings).toEqual([]);

    const temp = await temporary('ai-workflow-v1-notes-');
    try {
      await mkdir(join(temp, 'src'), { recursive: true });
      await writeFile(join(temp, 'src/index.ts'), 'export const ready = true;\n');
      await initializeProject(temp);
      const notes = await validateNotes(temp);
      expect(notes.valid).toBe(true);
      expect(notes.errors).toEqual([]);
    } finally {
      await rm(temp, { recursive: true, force: true });
    }
  });
});
