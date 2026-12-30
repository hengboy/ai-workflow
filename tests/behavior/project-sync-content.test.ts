import { describe, expect, it } from 'vitest';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parse } from 'yaml';
import { initializeProject, install } from '../../src/install/index.js';
import { packagePath } from '../../src/utils/schema.js';
import { temporary } from '../helpers.js';

const BEGIN = '<!-- ai-workflow:begin -->';
const END = '<!-- ai-workflow:end -->';
const hostEntries = ['.config/opencode/AGENTS.md', '.claude/CLAUDE.md', '.codex/AGENTS.md', '.gemini/AGENTS.md'] as const;

function ownedBlock(file: string): string {
  const begin = file.indexOf(BEGIN);
  const end = file.indexOf(END);
  expect(begin, 'the installed global entry must carry an owned block').toBeGreaterThanOrEqual(0);
  expect(end).toBeGreaterThan(begin);
  return file.slice(begin + BEGIN.length, end);
}

describe('project synchronization shipped instructions (v1.0)', () => {
  it('delivers the sync-hook-first global loading entry and safe shared sync-ai-workflow skill across all four hosts', async () => {
    const home = await temporary('ai-workflow-sync-content-');
    await install(['opencode', 'claude', 'codex', 'antigravity'], { home, opencodeVersion: 'v1' });

    for (const relative of hostEntries) {
      const body = ownedBlock(await readFile(join(home, relative), 'utf8'));
      expect(body).toContain('ai-workflow sync-hook --host <current-host>');
      expect(body).toContain('--phase --project <actual-root>');
      expect(body).toMatch(/explicitly\s+read\s+`?\.ai-workflow\/AGENTS\.md`?/i);
      expect(body).toContain('MEMORY.md');
      expect(body).toContain('/worker');
      const syncAt = body.indexOf('sync-hook');
      const readAt = body.indexOf('explicitly read `.ai-workflow/AGENTS.md`');
      expect(syncAt).toBeGreaterThanOrEqual(0);
      expect(readAt).toBeGreaterThan(syncAt);
    }

    const syncSkill = await readFile(join(home, '.agents/skills/sync-ai-workflow/SKILL.md'), 'utf8');
    expect(syncSkill).toMatch(/^name: sync-ai-workflow$/m);
    expect(syncSkill).toMatch(/ai-workflow sync\b/);
    expect(syncSkill).toContain('https://github.com/hengboy/ai-workflow.git');
    expect(syncSkill).toContain('authority_ref');
    expect(syncSkill).toContain('terminationBehavior');
    expect(syncSkill).toContain('ai-workflow-sync');

    const metadata = parse(await readFile(join(home, '.agents/skills/sync-ai-workflow/agents/openai.yaml'), 'utf8')) as {
      interface?: { display_name?: string; short_description?: string; default_prompt?: string };
    };
    expect(metadata.interface?.display_name).toBeTruthy();
    expect(metadata.interface?.default_prompt).toContain('$sync-ai-workflow');
  });

  it('initializes the five generated .ai-workflow files byte-identically from templates/project', async () => {
    const project = await temporary('ai-workflow-sync-project-');
    try {
      await mkdir(join(project, 'src'), { recursive: true });
      await writeFile(join(project, 'src/index.ts'), 'export const ready = true;\n');
      await initializeProject(project);

      for (const relative of [
        'AGENTS.md',
        'notes/README.md',
        'notes/AGENTS.md',
        'notes/implemented/AGENTS.md',
        'notes/archived/AGENTS.md',
      ]) {
        const source = await readFile(packagePath('templates/project', relative), 'utf8');
        const generated = await readFile(join(project, '.ai-workflow', relative), 'utf8');
        expect(generated, `${relative} must match templates/project/${relative}`).toBe(source);
      }
    } finally {
      await rm(project, { recursive: true, force: true });
    }
  });
});
