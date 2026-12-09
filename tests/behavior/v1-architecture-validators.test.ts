import { describe, expect, it } from 'vitest';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parse } from 'yaml';
import { computeContextBudget } from '../../src/ops/context-budget.js';
import { lintSkills } from '../../src/ops/skill-lint.js';
import { lintMemory } from '../../src/ops/memory-lint.js';
import { validateNotes } from '../../src/notes/validate.js';
import { exists } from '../../src/utils/fs.js';
import { packagePath } from '../../src/utils/schema.js';

const ROOT = process.cwd();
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
    const budget = await computeContextBudget(ROOT);
    const resident = budget.groups.find((group) => group.id === 'resident');
    const primary = budget.groups.find((group) => group.id === 'primary');

    expect(resident).toBeDefined();
    expect(primary).toBeDefined();
    expect(resident!.code_points).toBeLessThanOrEqual(2_000);
    expect(primary!.code_points).toBeLessThanOrEqual(10_000);
  });

  it('keeps templates/project/AGENTS.md and .ai-workflow/AGENTS.md byte-identical and ships only the three tiered subagent templates', async () => {
    const templateContract = await readFile(join(ROOT, 'templates/project/AGENTS.md'), 'utf8');
    const mirrorContract = await readFile(join(ROOT, '.ai-workflow/AGENTS.md'), 'utf8');
    expect(mirrorContract).toBe(templateContract);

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

  it('passes memory lint and notes validation on the repository', async () => {
    const memory = await lintMemory(ROOT);
    expect(memory.valid).toBe(true);
    expect(memory.warnings).toEqual([]);

    const notes = await validateNotes(ROOT);
    expect(notes.valid).toBe(true);
    expect(notes.errors).toEqual([]);
  });
});
