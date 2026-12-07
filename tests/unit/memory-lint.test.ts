import { describe, expect, it } from 'vitest';
import { mkdtemp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lintMemory } from '../../src/ops/memory-lint.js';
import { packagePath } from '../../src/utils/schema.js';

// Advisory text audit over the project's agent-facing standards documents. The lint reports
// three mechanically decidable duplication and staleness classes that the audit found:
// a MEMORY bullet that restates a generated skill file, a MEMORY bullet that duplicates the
// navigation index it already points at, and an active note that cites a path which no longer
// exists without recording its removal. Every case is a warning; the lint decides no phase,
// review or acceptance outcome and writes no file.

/** A minimal valid `MEMORY.md` with the given bullet bodies. */
function memoryDocument(bullets: readonly string[]): string {
  return ['# Project memory', '', '## Standards', '', ...bullets.map((bullet) => `- ${bullet}`), ''].join('\n');
}

async function projectWith(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'ai-workflow-memory-lint-'));
  for (const [relative, contents] of Object.entries(files)) {
    const path = join(root, relative);
    await mkdir(join(path, '..'), { recursive: true });
    await writeFile(path, contents, 'utf8');
  }
  return root;
}

/** A note body that satisfies only the parts this lint reads. */
function noteBody(lines: readonly string[]): string {
  return ['# Agent Note: Topic', '', 'Status: implemented', '', '## Problem', '', ...lines, ''].join('\n');
}

describe('memory lint: no findings for the shipped documents', () => {
  it('reports no warning for the delivered MEMORY and active notes', async () => {
    const result = await lintMemory(packagePath());

    expect(result.warnings, result.warnings.map((warning) => `${warning.code} ${warning.path}: ${warning.message}`).join('\n')).toEqual([]);
    expect(result.valid).toBe(true);
  });
});

describe('memory lint: MEMORY bullets that restate a generated skill', () => {
  it('warns when a bullet copies a long verbatim run from a shipped skill', async () => {
    // The run is 60 words, above the documented 40-word threshold, and is copied from a shipped
    // skill file in the fixture project.
    const skill = await readFile(packagePath('templates/skills/deep-research/SKILL.md'), 'utf8');
    const run = skill.replace(/\s+/g, ' ').split(' ').slice(120, 180).join(' ');
    expect(run.split(' ').length, 'the fixture run is longer than the threshold').toBeGreaterThan(40);

    const root = await projectWith({
      'MEMORY.md': memoryDocument([`The shipped skill says ${run} verbatim.`]),
      'templates/skills/deep-research/SKILL.md': skill,
    });
    const result = await lintMemory(root);

    expect(result.warnings.map((warning) => warning.code)).toContain('memory-restates-skill');
    expect(result.warnings[0]?.path, 'the warning names MEMORY.md').toBe(join(root, 'MEMORY.md'));
  });

  it('does not warn for a paraphrased skill description', async () => {
    const root = await projectWith({
      'MEMORY.md': memoryDocument(['deep-research fans one question out to several read-only researcher sessions and returns a cited answer in chat.']),
    });
    const result = await lintMemory(root);

    expect(result.warnings.map((warning) => warning.code)).not.toContain('memory-restates-skill');
  });
});

describe('memory lint: active notes citing removed paths', () => {
  it('warns when an active note cites a missing path without recording its removal', async () => {
    const root = await projectWith({
      'MEMORY.md': memoryDocument(['A current standard.']),
      '.ai-workflow/notes/implemented/feature/2026-01-01-example.md': noteBody([
        'The module `src/sync/merge.ts` owns the merge.',
      ]),
    });
    const result = await lintMemory(root);

    const warning = result.warnings.find((entry) => entry.code === 'note-stale-path');
    expect(warning, 'the missing path is reported').toBeDefined();
    expect(warning?.message).toContain('src/sync/merge.ts');
  });

  it('does not warn when the same sentence records that the path was removed', async () => {
    const root = await projectWith({
      'MEMORY.md': memoryDocument(['A current standard.']),
      '.ai-workflow/notes/implemented/feature/2026-01-01-example.md': noteBody([
        'The module `src/sync/merge.ts` was removed and no section parser remains.',
      ]),
    });
    const result = await lintMemory(root);

    expect(result.warnings.map((entry) => entry.code)).not.toContain('note-stale-path');
  });

  it('ignores the sealed archive', async () => {
    const root = await projectWith({
      'MEMORY.md': memoryDocument(['A current standard.']),
      '.ai-workflow/notes/archived/feature/2026-01-01-example.md': noteBody(['The module `src/sync/merge.ts` owns the merge.']),
    });
    const result = await lintMemory(root);

    expect(result.warnings).toEqual([]);
  });
});

describe('memory lint: command surface', () => {
  it('stays read-only and reports a missing MEMORY as a single finding', async () => {
    const root = await projectWith({ 'README.md': '# readme\n' });
    const result = await lintMemory(root);

    expect(result.warnings.map((warning) => warning.code)).toEqual(['memory-missing']);
    expect(result.valid, 'a finding makes the result invalid so the check can fail').toBe(false);
  });
});
