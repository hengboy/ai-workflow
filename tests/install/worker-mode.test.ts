import { describe, expect, it } from 'vitest';
import { execFile } from 'node:child_process';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { activateProfile, install, uninstall } from '../../src/install/index.js';
import { verifyInstallation } from '../../src/install/verify.js';
import { exists } from '../../src/utils/fs.js';
import { temporary } from '../helpers.js';

const execFileAsync = promisify(execFile);

const AGENT_DIRS = {
  codex: '.codex/agents',
  claude: '.claude/agents',
  opencode: '.config/opencode/agents',
  antigravity: '.gemini/config/agents',
} as const;

async function agentFilesIn(dir: string): Promise<string[]> {
  if (!(await exists(dir))) return [];
  return readdir(dir);
}

describe('install --mode worker (stage B)', () => {
  it('installs shared worker skill without creating per-host role agents across all four hosts, verifies cleanly, and removes everything on uninstall', async () => {
    const home = await temporary('ai-workflow-worker-mode-all-');
    const hosts = ['codex', 'claude', 'opencode', 'antigravity'] as const;

    const first = await install([...hosts], { home, mode: 'worker' });
    expect(first.mode).toBe('worker');
    expect(await exists(join(home, '.agents/skills/worker/SKILL.md'))).toBe(true);

    for (const host of hosts) {
      expect(await agentFilesIn(join(home, AGENT_DIRS[host]))).toEqual([]);
      expect(first.hosts[host]).toEqual([]);
    }

    const verified = await verifyInstallation(home);
    expect(verified.valid).toBe(true);

    // Idempotent reinstall
    const second = await install([...hosts], { home, mode: 'worker' });
    expect(second.mode).toBe('worker');
    for (const host of hosts) {
      expect(await agentFilesIn(join(home, AGENT_DIRS[host]))).toEqual([]);
    }

    // Uninstall removes shared skills and host entries
    await uninstall([...hosts], { home });
    expect(await exists(join(home, '.agents/skills/worker/SKILL.md'))).toBe(false);
    const manifest = JSON.parse(await readFile(join(home, '.config/ai-workflow/install-manifest.json'), 'utf8')) as {
      hosts: Record<string, unknown>;
    };
    expect(Object.keys(manifest.hosts)).toEqual([]);
  });

  it('ignores profile role entries with a warning in worker mode during install and profile activate', async () => {
    const home = await temporary('ai-workflow-worker-mode-profile-');
    await mkdir(join(home, '.config/ai-workflow/profiles'), { recursive: true });
    await writeFile(
      join(home, '.config/ai-workflow/profiles/team.yaml'),
      'version: 1.0.0\nagents:\n  backend:\n    codex: { model: gpt-5.6, reasoning_effort: high }\n',
    );
    await writeFile(join(home, '.config/ai-workflow/config.yaml'), 'active_profile: team\n');

    const installed = await install(['codex'], { home, mode: 'worker' });
    expect(await agentFilesIn(join(home, '.codex/agents'))).toEqual([]);
    expect(installed.warnings?.some((w) => /backend/i.test(w) && /worker/i.test(w))).toBe(true);

    const activated = await activateProfile('team', { home });
    expect(await agentFilesIn(join(home, '.codex/agents'))).toEqual([]);
    expect(activated.warnings?.some((w) => /backend/i.test(w) && /worker/i.test(w))).toBe(true);
  });

  it('keeps default roles mode unchanged and exposes --mode worker on the CLI', async () => {
    const homeRoles = await temporary('ai-workflow-mode-roles-');
    const homeWorker = await temporary('ai-workflow-mode-worker-cli-');

    await install(['codex'], { home: homeRoles });
    const roleFiles = (await agentFilesIn(join(homeRoles, '.codex/agents'))).sort();
    expect(roleFiles.length).toBe(9);
    expect(roleFiles).toContain('backend.toml');

    await execFileAsync('pnpm', ['exec', 'tsx', 'src/cli.ts', 'install', '--host', 'codex', '--home', homeWorker, '--mode', 'worker'], {
      cwd: process.cwd(),
      timeout: 30_000,
    });
    expect(await exists(join(homeWorker, '.agents/skills/worker/SKILL.md'))).toBe(true);
    expect(await agentFilesIn(join(homeWorker, '.codex/agents'))).toEqual([]);

    await execFileAsync('pnpm', ['exec', 'tsx', 'src/cli.ts', 'uninstall', '--host', 'codex', '--home', homeWorker], {
      cwd: process.cwd(),
      timeout: 30_000,
    });
    expect(await exists(join(homeWorker, '.agents/skills/worker/SKILL.md'))).toBe(false);
  });
});
