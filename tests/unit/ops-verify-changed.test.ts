import { describe, expect, it } from 'vitest';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { verifyChanged } from '../../src/ops/verify-changed.js';
import { changedPaths, snapshotTree, temporary } from '../helpers.js';

async function writeNavFixture(root: string): Promise<void> {
  await mkdir(join(root, '.ai-workflow/index'), { recursive: true });
  await writeFile(join(root, '.ai-workflow/index/navigation.json'), JSON.stringify({
    version: 1,
    module_roots: [],
    features: [
      {
        id: 'alpha',
        name: 'alpha',
        aliases: [],
        module_root: 'src',
        entries: ['src/alpha.ts'],
        symbols: [],
        related_files: ['src/alpha-helper.ts'],
        tests: ['tests/unit/alpha.test.ts', 'tests/unit/alpha-extra.test.ts'],
        depends_on: [],
        relations: [],
        owner_role: 'shared',
        responsibility: 'Alpha feature',
        read_scope: [],
        shared_entry: false,
      },
    ],
  }, null, 2));
}

describe('verifyChanged (V6)', () => {
  it('maps changed paths via navigation.json, executes each test, and reports command + exit code', async () => {
    const root = await temporary('ai-workflow-verify-changed-pass-');
    await writeNavFixture(root);
    const before = await snapshotTree(root);

    const calls: string[] = [];
    const result = await verifyChanged(root, ['src/alpha.ts'], async (cmd, args) => {
      calls.push(`${cmd} ${args.join(' ')}`);
      return { exitCode: 0, output: 'ok' };
    });

    expect(result.matched).toBe(true);
    expect(result.exitCode).toBe(0);
    expect(result.features).toEqual(['alpha']);
    expect(calls).toEqual([
      'pnpm exec vitest run tests/unit/alpha-extra.test.ts',
      'pnpm exec vitest run tests/unit/alpha.test.ts',
    ]);
    expect(result.report).toContain('pnpm exec vitest run tests/unit/alpha-extra.test.ts => exit 0');
    expect(result.report).toContain('pnpm exec vitest run tests/unit/alpha.test.ts => exit 0');
    expect(changedPaths(before, await snapshotTree(root))).toEqual([]);
  });

  it('returns exitCode 1 when any mapped test fails or when no feature matches', async () => {
    const root = await temporary('ai-workflow-verify-changed-fail-');
    await writeNavFixture(root);

    const failed = await verifyChanged(root, ['src/alpha-helper.ts'], async (_cmd, args) => ({
      exitCode: args.includes('tests/unit/alpha.test.ts') ? 1 : 0,
      output: 'failed',
    }));
    expect(failed.matched).toBe(true);
    expect(failed.exitCode).toBe(1);
    expect(failed.report).toContain('pnpm exec vitest run tests/unit/alpha.test.ts => exit 1');

    const unmatched = await verifyChanged(root, ['src/unknown.ts']);
    expect(unmatched.matched).toBe(false);
    expect(unmatched.exitCode).toBe(1);
  });
});
