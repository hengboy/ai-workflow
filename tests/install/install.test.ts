import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { activateProfile, getActiveProfile, install, uninstall } from '../../src/install/index.js';
import { exists } from '../../src/utils/fs.js';
import { temporary } from '../helpers.js';

const BEGIN = '<!-- ai-workflow:begin -->';
const END = '<!-- ai-workflow:end -->';

interface InstallManifestView {
  version: string;
  mode?: string;
  hosts: Record<string, Array<{ path: string; digest: string; kind: string }>>;
  contracts?: Record<string, { path: string; digest: string; created: boolean }>;
  skills_manifests?: Record<string, unknown>;
  sync_hooks?: Record<string, { kind: string; path: string; key: string }>;
  warnings?: string[];
}

async function readManifest(home: string): Promise<InstallManifestView> {
  return JSON.parse(await readFile(join(home, '.config/ai-workflow/install-manifest.json'), 'utf8')) as InstallManifestView;
}
function configPath(home: string): string {
  return join(home, '.config/ai-workflow/config.yaml');
}
async function writeConfig(home: string, contents: string): Promise<void> {
  await mkdir(join(home, '.config/ai-workflow'), { recursive: true });
  await writeFile(configPath(home), contents);
}
async function writeProfile(home: string, name: string, model = name): Promise<void> {
  const directory = join(home, '.config/ai-workflow/profiles');
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, `${name}.yaml`), `version: 1.0.0\nagents:\n  implementer:\n    codex: { model: ${model}, reasoning_effort: high }\n`);
}

describe('host installation (v1.0)', () => {
  it('activates an existing profile into config.yaml and injects per-host model and reasoning settings', async () => {
    const home = await temporary('ai-workflow-profile-activate-');
    await install(['codex', 'claude', 'opencode'], { home });
    await writeProfile(home, 'team', 'gpt-5.6');

    const report = await activateProfile('team', { home });

    expect(await getActiveProfile(home)).toBe('team');
    expect(report.active_profile).toBe('team');
    expect(report.installations.map((installation) => installation.host)).toEqual(['codex', 'claude', 'opencode']);
    const codex = report.installations.find((installation) => installation.host === 'codex');
    expect(codex?.agents.map((agent) => agent.name).sort()).toEqual(['implementer', 'reviewer', 'scout']);
    expect(codex?.agents.find((agent) => agent.name === 'implementer')).toMatchObject({
      model: 'gpt-5.6',
      reasoning_effort: 'high'
    });
    expect(codex?.agents.find((agent) => agent.name === 'scout')?.model).toBeUndefined();
    expect(report.warnings).toBeUndefined();
  });

  it('rejects a missing profile without changing the active profile', async () => {
    const home = await temporary('ai-workflow-profile-missing-');
    await install(['codex'], { home });

    await expect(activateProfile('missing', { home })).rejects.toThrow(/does not exist/);

    expect(await getActiveProfile(home)).toBeUndefined();
  });

  it('replaces the single active profile when another existing profile is enabled', async () => {
    const home = await temporary('ai-workflow-profile-switch-');
    await writeProfile(home, 'first', 'first');
    await writeProfile(home, 'second', 'second');
    await install(['codex'], { home });

    await activateProfile('first', { home });
    await activateProfile('second', { home });

    expect(await getActiveProfile(home)).toBe('second');
  });

  it('installs shared skills without per-host role files, then precisely uninstalls owned files', async () => {
    const home = await temporary('ai-workflow-home-');
    await mkdir(join(home, '.agents/plugins'), { recursive: true });
    await writeFile(join(home, '.agents/plugins/marketplace.json'), JSON.stringify({ plugins: [{ name: 'keep', version: '1' }], setting: true }));
    await mkdir(join(home, '.codex/agents'), { recursive: true });
    await writeFile(join(home, '.codex/agents/unrelated.md'), 'keep');

    await install(['codex', 'claude', 'opencode'], { home });

    expect(await exists(join(home, '.agents/skills/worker/SKILL.md'))).toBe(true);
    expect(await exists(join(home, '.agents/skills/git-message/SKILL.md'))).toBe(true);
    expect(await exists(join(home, '.agents/skills/switch-profile/SKILL.md'))).toBe(true);
    expect(await exists(join(home, '.codex/plugins/ai-workflow'))).toBe(false);
    expect(await exists(join(home, '.claude/skills/ai-workflow'))).toBe(false);
    expect(await exists(join(home, '.config/opencode/skills'))).toBe(false);
    expect(await exists(join(home, '.claude/skills'))).toBe(false);
    expect(await exists(join(home, '.codex/skills'))).toBe(false);
    expect(await readFile(join(home, '.agents/plugins/marketplace.json'), 'utf8')).toBe(JSON.stringify({ plugins: [{ name: 'keep', version: '1' }], setting: true }));

    await uninstall(['codex', 'claude', 'opencode'], { home });

    expect(await exists(join(home, '.codex/agents/unrelated.md'))).toBe(true);
    expect(await exists(join(home, '.agents/skills/worker/SKILL.md'))).toBe(false);
    const marketplace = JSON.parse(await readFile(join(home, '.agents/plugins/marketplace.json'), 'utf8')) as { plugins: Array<{ name: string }>; setting: boolean };
    expect(marketplace.plugins.some((plugin) => plugin.name === 'keep')).toBe(true);
    expect(marketplace.plugins.some((plugin) => plugin.name === 'ai-workflow')).toBe(false);
    expect(marketplace.setting).toBe(true);
  });

  it('installs each shipped skill with its metadata and nested reference playbooks', async () => {
    const home = await temporary('ai-workflow-skill-resources-');

    await install(['codex', 'claude', 'opencode'], { home });

    const root = join(home, '.agents/skills');
    expect(await exists(join(root, 'worker/SKILL.md'))).toBe(true);
    expect(await exists(join(root, 'worker/agents/openai.yaml'))).toBe(true);
    expect(await exists(join(root, 'worker/references/plan.md'))).toBe(true);
    expect(await exists(join(root, 'worker/references/split.md'))).toBe(true);
    expect(await exists(join(root, 'worker/references/feature.md'))).toBe(true);
    expect(await exists(join(root, 'worker/references/workspace.md'))).toBe(true);
    expect(await exists(join(root, 'worker/references/review.md'))).toBe(true);
    expect(await exists(join(root, 'worker/references/finish.md'))).toBe(true);
    expect(await exists(join(root, 'git-message/references/commit-message.md'))).toBe(true);
    expect(await exists(join(root, 'switch-profile/agents/openai.yaml'))).toBe(true);
    expect(await exists(join(root, 'setup-ai-workflow/agents/openai.yaml'))).toBe(true);
  });

  it('removes previously managed prefixed skill directories during an upgrade', async () => {
    const home = await temporary('ai-workflow-skill-upgrade-');
    const legacy = join(home, '.config/opencode/skills/ai-workflow-git-message');
    const unrelated = join(home, '.config/opencode/skills/ai-workflow-unrelated');
    await mkdir(legacy, { recursive: true });
    await writeFile(join(legacy, 'SKILL.md'), 'legacy managed skill');
    await mkdir(unrelated, { recursive: true });
    await writeFile(join(unrelated, 'SKILL.md'), 'keep');
    await mkdir(join(home, '.config/ai-workflow'), { recursive: true });
    await writeFile(join(home, '.config/ai-workflow/install-manifest.json'), JSON.stringify({
      version: '0.1.0',
      installed_at: new Date(0).toISOString(),
      hosts: { opencode: [{ path: '.config/opencode/skills/ai-workflow-git-message', digest: 'old', kind: 'directory' }] }
    }));

    await install(['opencode'], { home, version: '1.0.0' });

    expect(await exists(legacy)).toBe(false);
    expect(await exists(join(home, '.agents/skills/git-message/SKILL.md'))).toBe(true);
    expect(await exists(unrelated)).toBe(true);
  });

  it('preserves user-edited managed skill files and unrelated files in the shared skills directory', async () => {
    const home = await temporary('ai-workflow-shared-skill-safety-');
    await install(['codex', 'claude', 'opencode'], { home });
    await mkdir(join(home, '.agents/skills/tdd'), { recursive: true });
    await writeFile(join(home, '.agents/skills/tdd/SKILL.md'), 'keep');
    await writeFile(join(home, '.agents/skills/worker/notes.md'), 'user note');
    await writeFile(join(home, '.agents/skills/git-message/SKILL.md'), 'tampered');

    await install(['codex', 'claude', 'opencode'], { home, version: '1.0.0' });

    expect(await readFile(join(home, '.agents/skills/tdd/SKILL.md'), 'utf8')).toBe('keep');
    expect(await readFile(join(home, '.agents/skills/worker/notes.md'), 'utf8')).toBe('user note');
    expect(await readFile(join(home, '.agents/skills/git-message/SKILL.md'), 'utf8')).toBe('tampered');
  });

  it('installs shared skills for a single host install and uninstalls only that host', async () => {
    const home = await temporary('ai-workflow-single-host-');
    await install(['claude'], { home });

    expect(await exists(join(home, '.agents/skills/worker/SKILL.md'))).toBe(true);
    expect(await exists(join(home, '.claude/CLAUDE.md'))).toBe(true);

    await uninstall(['claude'], { home });

    expect(await exists(join(home, '.agents/skills/worker/SKILL.md'))).toBe(false);
  });

  it('keeps shared skills when one host is uninstalled while others remain', async () => {
    const home = await temporary('ai-workflow-partial-uninstall-');
    await install(['codex', 'claude'], { home });

    await uninstall(['codex'], { home });

    expect(await exists(join(home, '.agents/skills/worker/SKILL.md'))).toBe(true);
    const manifest = await readManifest(home);
    expect(Object.keys(manifest.hosts)).toEqual(['claude']);
  });

  it('strips the legacy ai-workflow entry from an existing shared marketplace on install', async () => {
    const home = await temporary('ai-workflow-marketplace-migration-');
    await mkdir(join(home, '.agents/plugins'), { recursive: true });
    await writeFile(join(home, '.agents/plugins/marketplace.json'), JSON.stringify({
      name: 'ai-workflow-local',
      plugins: [
        { name: 'ai-workflow', source: { source: 'local', path: './.codex/plugins/ai-workflow' }, policy: { installation: 'INSTALLED_BY_DEFAULT', authentication: 'ON_INSTALL' }, category: 'Productivity', version: '0.1.0' },
        { name: 'keep', version: '1' }
      ],
      setting: true
    }));

    await install(['codex', 'claude', 'opencode'], { home });

    const marketplace = JSON.parse(await readFile(join(home, '.agents/plugins/marketplace.json'), 'utf8')) as { name: string; plugins: Array<{ name: string }>; setting: boolean };
    expect(marketplace.plugins.some((plugin) => plugin.name === 'ai-workflow')).toBe(false);
    expect(marketplace.plugins.some((plugin) => plugin.name === 'keep')).toBe(true);
    expect(marketplace.setting).toBe(true);
  });

  it('leaves a malformed legacy marketplace untouched and still installs', async () => {
    const home = await temporary('ai-workflow-malformed-marketplace-');
    await mkdir(join(home, '.agents/plugins'), { recursive: true });
    await writeFile(join(home, '.agents/plugins/marketplace.json'), '[]');

    await install(['codex', 'claude', 'opencode'], { home });

    expect(await readFile(join(home, '.agents/plugins/marketplace.json'), 'utf8')).toBe('[]');
    expect(await exists(join(home, '.agents/skills/worker/SKILL.md'))).toBe(true);
  });

  it('rejects a legacy profile containing task-worker atomically and names the role', async () => {
    const home = await temporary('ai-workflow-profile-legacy-');
    await install(['codex'], { home });
    const directory = join(home, '.config/ai-workflow/profiles');
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, 'legacy.yaml'), 'version: 1.0.0\nagents:\n  task-worker:\n    codex: { model: legacy, reasoning_effort: low }\n');
    await expect(activateProfile('legacy', { home })).rejects.toThrow(/task-worker/);
    expect(await getActiveProfile(home)).toBeUndefined();
  });

  it.each([
    ['a numeric active_profile', 'active_profile: 123\n'],
    ['an empty active_profile', 'active_profile: ""\n'],
    ['a path-like active_profile', 'active_profile: ../x\n']
  ])('rejects %s during install before writing any managed file (AC-009)', async (_label, contents) => {
    const home = await temporary('ai-workflow-install-invalid-active-');
    await writeConfig(home, contents);
    const configBefore = await readFile(configPath(home));

    await expect(install(['codex'], { home })).rejects.toThrow(/active_profile/);

    expect(await exists(join(home, '.agents/skills/worker/SKILL.md'))).toBe(false);
    expect(await readFile(configPath(home))).toEqual(configBefore);
  });

  it('rejects an illegal config active_profile during activation before writing (AC-009)', async () => {
    const home = await temporary('ai-workflow-activate-invalid-active-');
    await writeProfile(home, 'team', 'gpt-5.6');
    await install(['codex'], { home });
    await writeConfig(home, 'active_profile: 123\n');
    const configBefore = await readFile(configPath(home));

    await expect(activateProfile('team', { home })).rejects.toThrow(/active_profile/);

    expect(await readFile(configPath(home))).toEqual(configBefore);
  });

  it('leaves config.yaml unchanged when a host is uninstalled (regression)', async () => {
    const home = await temporary('ai-workflow-uninstall-config-');
    await writeProfile(home, 'team', 'gpt-5.6');
    await writeConfig(home, 'version: 1\nactive_profile: team\n');
    await install(['codex'], { home });
    const before = await readFile(configPath(home));

    await uninstall(['codex'], { home });

    expect(await readFile(configPath(home))).toEqual(before);
  });

  it('AC-009 uninstall removes only the managed block and preserves outside text', async () => {
    const home = await temporary('ai-workflow-uninstall-block-');
    const path = join(home, '.config/opencode/AGENTS.md');
    const original = 'user header\n';
    await mkdir(join(home, '.config/opencode'), { recursive: true });
    await writeFile(path, original);
    await install(['opencode'], { home });

    const installed = await readFile(path, 'utf8');
    const begin = installed.indexOf(BEGIN);
    const end = installed.indexOf(END);
    expect(begin).toBeGreaterThanOrEqual(0);
    expect(end).toBeGreaterThan(begin);

    await uninstall(['opencode'], { home });

    const expected = installed.slice(0, begin) + installed.slice(end + END.length);
    const after = await readFile(path, 'utf8');
    expect(after).toBe(expected);
    expect(after.startsWith(original)).toBe(true);
    expect(after).not.toContain(BEGIN);
    expect(await exists(path)).toBe(true);
  });

  it('AC-009 uninstall skips a hand-edited block and keeps the file', async () => {
    const home = await temporary('ai-workflow-uninstall-edited-');
    const path = join(home, '.config/opencode/AGENTS.md');
    await install(['opencode'], { home });
    const installed = await readFile(path, 'utf8');
    const edited = installed.replace(`${BEGIN}\n`, `${BEGIN}\nuser edit `);
    await writeFile(path, edited);

    const report = await uninstall(['opencode'], { home });

    expect(report.skipped ?? []).toContain('.config/opencode/AGENTS.md');
    expect(await readFile(path, 'utf8')).toBe(edited);
    expect(await exists(path)).toBe(true);
  });

  it('AC-009 uninstall deletes the file when it created it and no other content remains', async () => {
    const home = await temporary('ai-workflow-uninstall-created-');
    const path = join(home, '.config/opencode/AGENTS.md');
    await install(['opencode'], { home });
    expect(await exists(path)).toBe(true);

    await uninstall(['opencode'], { home });

    expect(await exists(path)).toBe(false);
  });

  it('AC-009 uninstall keeps an empty pre-existing file it did not create', async () => {
    const home = await temporary('ai-workflow-uninstall-preexisting-');
    const path = join(home, '.config/opencode/AGENTS.md');
    await mkdir(join(home, '.config/opencode'), { recursive: true });
    await writeFile(path, '');
    await install(['opencode'], { home });
    expect(await readFile(path, 'utf8')).toContain(BEGIN);

    await uninstall(['opencode'], { home });

    const after = await readFile(path, 'utf8');
    expect(await exists(path)).toBe(true);
    expect(after).not.toContain(BEGIN);
    expect(after.trim()).toBe('');
  });

  it('AC-001 installing antigravity creates its native shared-skills layout, three tiered subagents, and records owned manifest entries', async () => {
    const home = await temporary('ai-workflow-antigravity-install-');

    await install(['antigravity'], { home });

    expect(await exists(join(home, '.agents/skills/worker/SKILL.md'))).toBe(true);
    expect(await exists(join(home, '.gemini/config/agents/scout.md'))).toBe(true);
    expect(await exists(join(home, '.gemini/config/agents/implementer.md'))).toBe(true);
    expect(await exists(join(home, '.gemini/config/agents/reviewer.md'))).toBe(true);
    expect(await exists(join(home, '.gemini/AGENTS.md'))).toBe(true);
    expect(await exists(join(home, '.gemini/config/skills.json'))).toBe(true);
    expect(await exists(join(home, '.gemini/config/hooks.json'))).toBe(true);

    const manifest = await readManifest(home);
    expect(manifest.hosts.antigravity?.map((entry) => entry.path).sort()).toEqual([
      '.gemini/config/agents/implementer.md',
      '.gemini/config/agents/reviewer.md',
      '.gemini/config/agents/scout.md',
    ]);
    expect(manifest.contracts?.antigravity?.path).toBe('.gemini/AGENTS.md');
    expect(manifest.skills_manifests?.antigravity).toBeDefined();
    expect(manifest.sync_hooks?.antigravity).toMatchObject({
      kind: 'named_hook', path: '.gemini/config/hooks.json', key: 'ai-workflow-sync'
    });
  });

  it('AC-001 installing and uninstalling all four hosts removes all owned artifacts cleanly', async () => {
    const home = await temporary('ai-workflow-all-four-hosts-');

    await install(['codex', 'claude', 'opencode', 'antigravity'], { home });
    const installedManifest = await readManifest(home);
    expect(Object.keys(installedManifest.hosts).sort()).toEqual(['antigravity', 'claude', 'codex', 'opencode']);

    await uninstall(['codex', 'claude', 'opencode', 'antigravity'], { home });
    expect(await exists(join(home, '.agents/skills/worker/SKILL.md'))).toBe(false);
    const manifest = await readManifest(home);
    expect(Object.keys(manifest.hosts)).toEqual([]);
    expect(manifest.contracts).toBeUndefined();
    expect(manifest.sync_hooks).toBeUndefined();
    expect(manifest.skills_manifests).toBeUndefined();
  });
});
