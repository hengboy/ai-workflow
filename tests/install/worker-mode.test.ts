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

describe('v1.0 unified shared-skills installation', () => {
  it('installs shared worker skill without creating per-host role agents across all four hosts, verifies cleanly, and removes everything on uninstall', async () => {
    const home = await temporary('ai-workflow-v1-install-all-');
    const hosts = ['codex', 'claude', 'opencode', 'antigravity'] as const;

    const first = await install([...hosts], { home });
    expect(first.mode).toBe('worker');
    expect(await exists(join(home, '.agents/skills/worker/SKILL.md'))).toBe(true);

    for (const host of hosts) {
      expect(await agentFilesIn(join(home, AGENT_DIRS[host]))).toEqual([]);
      expect(first.hosts[host]).toEqual([]);
    }

    const verified = await verifyInstallation(home);
    expect(verified.valid).toBe(true);

    const second = await install([...hosts], { home });
    expect(second.mode).toBe('worker');
    for (const host of hosts) {
      expect(await agentFilesIn(join(home, AGENT_DIRS[host]))).toEqual([]);
    }

    await uninstall([...hosts], { home });
    expect(await exists(join(home, '.agents/skills/worker/SKILL.md'))).toBe(false);
    const manifest = JSON.parse(await readFile(join(home, '.config/ai-workflow/install-manifest.json'), 'utf8')) as {
      hosts: Record<string, unknown>;
    };
    expect(Object.keys(manifest.hosts)).toEqual([]);
  });

  it('ignores profile role entries with a warning during install and profile activate', async () => {
    const home = await temporary('ai-workflow-v1-profile-warning-');
    await mkdir(join(home, '.config/ai-workflow/profiles'), { recursive: true });
    await writeFile(
      join(home, '.config/ai-workflow/profiles/team.yaml'),
      'version: 1.0.0\nagents:\n  backend:\n    codex: { model: gpt-5.6, reasoning_effort: high }\n',
    );
    await writeFile(join(home, '.config/ai-workflow/config.yaml'), 'active_profile: team\n');

    const installed = await install(['codex'], { home });
    expect(await agentFilesIn(join(home, '.codex/agents'))).toEqual([]);
    expect(installed.warnings?.some((w) => /backend/i.test(w) && /worker/i.test(w))).toBe(true);

    const activated = await activateProfile('team', { home });
    expect(await agentFilesIn(join(home, '.codex/agents'))).toEqual([]);
    expect(activated.warnings?.some((w) => /backend/i.test(w) && /worker/i.test(w))).toBe(true);
  });

  it('installs and uninstalls cleanly through the CLI without writing host agent files', async () => {
    const home = await temporary('ai-workflow-v1-cli-install-');

    await execFileAsync('pnpm', ['exec', 'tsx', 'src/cli.ts', 'install', '--host', 'codex', '--home', home], {
      cwd: process.cwd(),
      timeout: 30_000,
    });
    expect(await exists(join(home, '.agents/skills/worker/SKILL.md'))).toBe(true);
    expect(await agentFilesIn(join(home, '.codex/agents'))).toEqual([]);

    await execFileAsync('pnpm', ['exec', 'tsx', 'src/cli.ts', 'uninstall', '--host', 'codex', '--home', home], {
      cwd: process.cwd(),
      timeout: 30_000,
    });
    expect(await exists(join(home, '.agents/skills/worker/SKILL.md'))).toBe(false);
  });
});
