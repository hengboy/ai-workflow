import { afterEach, describe, expect, it, vi } from 'vitest';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { install, uninstall, activateProfile } from '../../src/install/index.js';
import { exists } from '../../src/utils/fs.js';
import { temporary, snapshotTree, changedPaths } from '../helpers.js';
import type { Host } from '../../src/workflow/types.js';

const fault = vi.hoisted(() => ({ suffix: '', after: false }));
vi.mock('../../src/utils/fs.js', async (load) => {
  const actual = await load<typeof import('../../src/utils/fs.js')>();
  return { ...actual, atomicWrite: async (path: string, contents: string | Buffer) => {
    if (fault.suffix && path.endsWith(fault.suffix)) {
      fault.suffix = '';
      if (fault.after) await actual.atomicWrite(path, contents);
      throw new Error('injected publication failure');
    }
    await actual.atomicWrite(path, contents);
  } };
});
const homes: string[] = [];
async function home(): Promise<string> { const root = await temporary(); homes.push(root); return root; }
afterEach(async () => { fault.suffix = ''; fault.after = false; await Promise.all(homes.splice(0).map((root) => rm(root, { recursive: true, force: true }))); });

describe('installation ownership and rollback', () => {
  it('reports edited managed skills as skipped on reinstall and uninstall, including a later reinstall', async () => {
    const root = await home();
    await install(['codex'], { home: root });
    const paths = ['.agents/skills/worker/SKILL.md'];
    for (const path of paths) await writeFile(join(root, path), 'user changes');
    expect((await install(['codex'], { home: root })).skipped).toEqual(expect.arrayContaining(paths));
    expect((await uninstall(['codex'], { home: root })).skipped).toEqual(expect.arrayContaining(paths));
    expect((await install(['codex'], { home: root })).skipped).toEqual(expect.arrayContaining(paths));
    for (const path of paths) expect(await readFile(join(root, path), 'utf8')).toBe('user changes');
  });

  it.each([false, true])('rolls back fresh installation when skill publication fails (after write: %s)', async (after) => {
    const root = await home();
    await writeFile(join(root, 'keep.txt'), 'user');
    fault.suffix = '/worker/SKILL.md'; fault.after = after;
    await expect(install(['codex'], { home: root })).rejects.toThrow('injected publication failure');
    expect(await readdir(root)).toEqual(['keep.txt']);
  });

  it('restores config.yaml on activation failure (AC-003)', async () => {
    const root = await home();
    await mkdir(join(root, '.config/ai-workflow/profiles'), { recursive: true });
    for (const name of ['first', 'second']) await writeFile(join(root, `.config/ai-workflow/profiles/${name}.yaml`), `version: 1.0.0\nagents:\n  implementer:\n    codex: { model: ${name}, reasoning_effort: high }\n`);
    await install(['codex'], { home: root });
    await activateProfile('first', { home: root });
    const configPath = join(root, '.config/ai-workflow/config.yaml');
    const configBefore = await readFile(configPath);
    fault.suffix = '/.codex/AGENTS.md'; fault.after = true;
    await expect(activateProfile('second', { home: root })).rejects.toThrow('injected publication failure');
    expect(await readFile(configPath)).toEqual(configBefore);
  });

  it('removes a newly created config.yaml on activation failure (AC-003)', async () => {
    const root = await home();
    await mkdir(join(root, '.config/ai-workflow/profiles'), { recursive: true });
    await writeFile(join(root, '.config/ai-workflow/profiles/team.yaml'), 'version: 1.0.0\nagents:\n  implementer:\n    codex: { model: team, reasoning_effort: high }\n');
    await install(['codex'], { home: root });
    const configPath = join(root, '.config/ai-workflow/config.yaml');
    expect(await exists(configPath)).toBe(false);
    fault.suffix = '/.codex/AGENTS.md'; fault.after = true;
    await expect(activateProfile('team', { home: root })).rejects.toThrow('injected publication failure');
    expect(await exists(configPath)).toBe(false);
  });

  it.each([false, true])('AC-015 rolls back every global instruction file, manifest and skill when a global write fails (after write: %s)', async (after) => {
    const root = await home();
    const codexPath = join(root, '.codex/AGENTS.md');
    const codexBytes = 'codex user content\n';
    await mkdir(join(root, '.codex'), { recursive: true });
    await writeFile(codexPath, codexBytes);
    fault.suffix = '/.config/opencode/AGENTS.md';
    fault.after = after;

    await expect(install(['codex', 'claude', 'opencode'], { home: root })).rejects.toThrow('injected publication failure');

    expect(await readFile(codexPath, 'utf8')).toBe(codexBytes);
    expect(await exists(join(root, '.claude/CLAUDE.md'))).toBe(false);
    expect(await exists(join(root, '.config/opencode/AGENTS.md'))).toBe(false);
    expect(await exists(join(root, '.config/ai-workflow/install-manifest.json'))).toBe(false);
    expect(await exists(join(root, '.agents/skills/worker/SKILL.md'))).toBe(false);
  });
});

describe('Antigravity atomic rollback on native config publication failure', () => {
  const antigravity = 'antigravity' as Host;
  const skillsBytes = `${JSON.stringify({ entries: [{ path: '/user/skills' }], inherits: ['/user/base'] }, null, 2)}\n`;
  const agentsBytes = '# User global contract prose\n\nIndependent bytes.\n';
  const hooksBytes = `${JSON.stringify({ _otty: { scale: 1 } }, null, 2)}\n`;

  async function seedAntigravityState(root: string): Promise<void> {
    await mkdir(join(root, '.gemini/config'), { recursive: true });
    await writeFile(join(root, '.gemini/config/skills.json'), skillsBytes);
    await writeFile(join(root, '.gemini/AGENTS.md'), agentsBytes);
    await writeFile(join(root, '.gemini/config/hooks.json'), hooksBytes);
  }

  it.each([
    ['.gemini/config/skills.json', false],
    ['.gemini/config/skills.json', true],
    ['.gemini/config/hooks.json', false],
    ['.gemini/config/hooks.json', true],
  ])('AC-004 restores every pre-existing file byte-for-byte and leaves no new files when %s publication fails (after write: %s)', async (suffix, after) => {
    const root = await home();
    await seedAntigravityState(root);
    const before = await snapshotTree(root);

    fault.suffix = suffix;
    fault.after = after;
    await expect(install([antigravity], { home: root })).rejects.toThrow('injected publication failure');

    expect(changedPaths(before, await snapshotTree(root))).toEqual([]);
    expect(await readFile(join(root, '.gemini/config/skills.json'), 'utf8')).toBe(skillsBytes);
    expect(await readFile(join(root, '.gemini/AGENTS.md'), 'utf8')).toBe(agentsBytes);
    expect(await readFile(join(root, '.gemini/config/hooks.json'), 'utf8')).toBe(hooksBytes);
    expect(await exists(join(root, '.config/ai-workflow/install-manifest.json'))).toBe(false);
    expect(await exists(join(root, '.agents/skills'))).toBe(false);
    expect(await exists(join(root, '.gemini/config/agents'))).toBe(false);
  });
});
