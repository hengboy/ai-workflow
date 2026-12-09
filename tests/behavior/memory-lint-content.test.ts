import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import { lintMemory } from '../../src/ops/memory-lint.js';
import { packagePath } from '../../src/utils/schema.js';

function flat(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

describe('memory lint command surface and repository health (v1.0)', () => {
  it('documents ai-workflow memory lint in README and MEMORY', async () => {
    const readme = flat(await readFile(packagePath('README.md'), 'utf8'));
    const memory = flat(await readFile(packagePath('MEMORY.md'), 'utf8'));

    expect(readme).toMatch(/ai-workflow memory lint/);
    expect(readme).toMatch(/ai-workflow memory lint[^.]{0,80}--project/i);
    expect(memory).toContain('memory lint');
  });

  it('passes read-only memory lint on the delivered repository with zero warnings', async () => {
    const result = await lintMemory(packagePath());
    expect(result.valid).toBe(true);
    expect(result.warnings).toEqual([]);
  });
});
