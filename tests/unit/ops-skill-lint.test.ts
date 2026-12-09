import { describe, expect, it } from 'vitest';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { lintSkills } from '../../src/ops/skill-lint.js';
import { changedPaths, snapshotTree, temporary } from '../helpers.js';

describe('lintSkills (V4 & V5)', () => {
  it('warns on missing trigger phrase and flat >200-line skills without references/ while staying read-only', async () => {
    const root = await temporary('ai-workflow-skill-lint-');
    const goodDir = join(root, 'templates/skills/good-skill');
    const noTriggerDir = join(root, 'templates/skills/no-trigger');
    const flatDir = join(root, 'templates/skills/flat-long');
    const structuredLongDir = join(root, 'templates/skills/structured-long');

    await mkdir(goodDir, { recursive: true });
    await writeFile(join(goodDir, 'SKILL.md'), '---\nname: good-skill\ndescription: Short helper. Use when testing.\n---\n\n# Good\n');

    await mkdir(noTriggerDir, { recursive: true });
    await writeFile(join(noTriggerDir, 'SKILL.md'), '---\nname: no-trigger\ndescription: Does stuff without trigger.\n---\n\n# No trigger\n');

    const longBody = Array.from({ length: 205 }, (_, i) => `Line ${i + 1}`).join('\n');
    await mkdir(flatDir, { recursive: true });
    await writeFile(join(flatDir, 'SKILL.md'), `---\nname: flat-long\ndescription: Use for flat checks.\n---\n\n${longBody}\n`);

    await mkdir(join(structuredLongDir, 'references'), { recursive: true });
    await writeFile(join(structuredLongDir, 'SKILL.md'), `---\nname: structured-long\ndescription: Use at build time.\n---\n\n${longBody}\n`);
    await writeFile(join(structuredLongDir, 'references/guide.md'), '# Guide\n');

    const before = await snapshotTree(root);
    const result = await lintSkills(root);
    const after = await snapshotTree(root);

    expect(result.valid).toBe(true);
    expect(changedPaths(before, after)).toEqual([]);
    expect(result.warnings).toEqual([
      expect.objectContaining({
        code: 'skill-structure-flat',
        path: join(flatDir, 'SKILL.md'),
      }),
      expect.objectContaining({
        code: 'skill-description-missing-trigger',
        path: join(noTriggerDir, 'SKILL.md'),
      }),
    ]);
  });
});
