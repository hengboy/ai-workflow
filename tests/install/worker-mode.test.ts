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

const EXPECTED_AGENTS = {
  codex: ['implementer.toml', 'reviewer.toml', 'scout.toml'],
  claude: ['implementer.md', 'reviewer.md', 'scout.md'],
  opencode: ['implementer.md', 'reviewer.md', 'scout.md'],
  antigravity: ['implementer.md', 'reviewer.md', 'scout.md'],
} as const;

async function agentFilesIn(dir: string): Promise<string[]> {
  if (!(await exists(dir))) return [];
  return (await readdir(dir)).sort();
}

describe('v1.0 unified shared-skills and tiered subagent installation', () => {
  it('installs shared worker skill and the three tiered subagents across all four hosts, verifies cleanly, and removes everything on uninstall', async () => {
    const home = await temporary('ai-workflow-v1-install-all-');
    const hosts = ['codex', 'claude', 'opencode', 'antigravity'] as const;

    const first = await install([...hosts], { home });
    expect(first.mode).toBe('worker');
    expect(await exists(join(home, '.agents/skills/worker/SKILL.md'))).toBe(true);

    for (const host of hosts) {
      expect(await agentFilesIn(join(home, AGENT_DIRS[host]))).toEqual(EXPECTED_AGENTS[host]);
      expect(first.hosts[host]?.map((entry) => entry.path).sort()).toEqual(
        EXPECTED_AGENTS[host].map((file) => `${AGENT_DIRS[host]}/${file}`),
      );
    }

    const verified = await verifyInstallation(home);
    expect(verified.valid).toBe(true);

    const second = await install([...hosts], { home });
    expect(second.mode).toBe('worker');
    for (const host of hosts) {
      expect(await agentFilesIn(join(home, AGENT_DIRS[host]))).toEqual(EXPECTED_AGENTS[host]);
    }

    await uninstall([...hosts], { home });
    expect(await exists(join(home, '.agents/skills/worker/SKILL.md'))).toBe(false);
    for (const host of hosts) {
      expect(await agentFilesIn(join(home, AGENT_DIRS[host]))).toEqual([]);
    }
    const manifest = JSON.parse(await readFile(join(home, '.config/ai-workflow/install-manifest.json'), 'utf8')) as {
      hosts: Record<string, unknown>;
    };
    expect(Object.keys(manifest.hosts)).toEqual([]);
  });

  it('applies tiered subagent profile settings during install and profile activate', async () => {
    const home = await temporary('ai-workflow-v1-profile-apply-');
    await mkdir(join(home, '.config/ai-workflow/profiles'), { recursive: true });
    await writeFile(
      join(home, '.config/ai-workflow/profiles/team.yaml'),
      [
        'version: 1.0.0',
        'agents:',
        '  scout:',
        '    codex: { model: gpt-5.6-mini, reasoning_effort: low }',
        '  implementer:',
        '    codex: { model: gpt-5.6, reasoning_effort: high }',
        '',
      ].join('\n'),
    );
    await writeFile(join(home, '.config/ai-workflow/config.yaml'), 'active_profile: team\n');

    const installed = await install(['codex'], { home });
    expect(await agentFilesIn(join(home, '.codex/agents'))).toEqual(EXPECTED_AGENTS.codex);
    expect(installed.warnings).toBeUndefined();
    const scoutToml = await readFile(join(home, '.codex/agents/scout.toml'), 'utf8');
    expect(scoutToml).toContain('model = "gpt-5.6-mini"');
    expect(scoutToml).toContain('model_reasoning_effort = "low"');
    const reviewerToml = await readFile(join(home, '.codex/agents/reviewer.toml'), 'utf8');
    expect(reviewerToml).not.toContain('model =');

    const activated = await activateProfile('team', { home });
    expect(activated.warnings).toBeUndefined();
    const codexInstall = activated.installations.find((entry) => entry.host === 'codex');
    expect(codexInstall?.agents.find((agent) => agent.name === 'scout')).toMatchObject({
      model: 'gpt-5.6-mini',
      reasoning_effort: 'low',
    });
    expect(codexInstall?.agents.find((agent) => agent.name === 'implementer')).toMatchObject({
      model: 'gpt-5.6',
      reasoning_effort: 'high',
    });
    expect(codexInstall?.agents.find((agent) => agent.name === 'reviewer')?.model).toBeUndefined();
  });

  it('installs and uninstalls cleanly through the CLI with the three tiered host subagents', async () => {
    const home = await temporary('ai-workflow-v1-cli-install-');

    await execFileAsync('pnpm', ['exec', 'tsx', 'src/cli.ts', 'install', '--host', 'codex', '--home', home], {
      cwd: process.cwd(),
      timeout: 30_000,
    });
    expect(await exists(join(home, '.agents/skills/worker/SKILL.md'))).toBe(true);
    expect(await agentFilesIn(join(home, '.codex/agents'))).toEqual(EXPECTED_AGENTS.codex);

    await execFileAsync('pnpm', ['exec', 'tsx', 'src/cli.ts', 'uninstall', '--host', 'codex', '--home', home], {
      cwd: process.cwd(),
      timeout: 30_000,
    });
    expect(await exists(join(home, '.agents/skills/worker/SKILL.md'))).toBe(false);
    expect(await agentFilesIn(join(home, '.codex/agents'))).toEqual([]);
  });
});
