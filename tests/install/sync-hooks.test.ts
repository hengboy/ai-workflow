import { afterEach, describe, expect, it, vi } from 'vitest';
import { mkdir, readdir, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { install, uninstall } from '../../src/install/index.js';
import { exists } from '../../src/utils/fs.js';
import { packagePath } from '../../src/utils/schema.js';
import { temporary } from '../helpers.js';
import type { Host } from '../../src/workflow/types.js';

// External filesystem-boundary fault: intercept only the native-config rename target so the
// real installer transaction (not an internal product helper) is exercised end to end.
const fault = vi.hoisted(() => ({ armed: false, target: '', after: false }));
vi.mock('node:fs/promises', async (load) => {
  const actual = await load<typeof import('node:fs/promises')>();
  return {
    ...actual,
    rename: async (oldPath: Parameters<typeof actual.rename>[0], newPath: Parameters<typeof actual.rename>[1]) => {
      if (fault.armed && String(newPath).endsWith(fault.target)) {
        fault.armed = false;
        if (!fault.after) throw new Error(`injected native configuration failure before rename: ${fault.target}`);
        await actual.rename(oldPath, newPath);
        throw new Error(`injected native configuration failure after rename: ${fault.target}`);
      }
      return actual.rename(oldPath, newPath);
    },
  };
});

/**
 * Frozen native synchronization deployment contract for slice 2.4.
 *
 * `install(hosts, { home, opencodeVersion })` / `uninstall(hosts, { home })` deploy one
 * shared native entry per host into a disposable HOME and must stay additive:
 *
 *   - Claude  -> `<home>/.claude/settings.json` nested `hooks[event] = Group[]`
 *                with `Group.hooks = [{ type: 'command', command }]`.
 *   - Codex   -> `<home>/.codex/hooks.json` with the same nested shape.
 *   - OpenCode-> owned plugin `<home>/.config/opencode/plugins/ai-workflow-sync.js`.
 *
 * The owned hook command is the built local CLI, both paths shell-quoted:
 *   "<node>" "<package>/dist/cli.js" sync-hook --host <host>
 *
 * Install freezes an optional public report:
 *   synchronization: Array<{ host, status, active, warnings }>
 *   - claude   status 'installed'        active false (the installer cannot prove a
 *              loaded session; 'installed' is not a universal active guarantee)
 *   - codex    status 'trust_required'   active false (no trust bypass)
 *   - opencode status 'restart_required' active false (plugin loads on restart)
 *   - disabled native config -> status 'disabled', active false, config left untouched
 *   - unowned host-scoped legacy `sync-ai-workflow/SKILL.md` survives and its exact
 *     path is reported in the opencode warnings.
 */
interface SynchronizationReport { host: Host; status: string; active: boolean; warnings: string[] }
type InstallResult = Awaited<ReturnType<typeof install>> & { synchronization?: SynchronizationReport[] };

interface HookEntry { type?: string; command?: string; [key: string]: unknown }
interface HookGroup { matcher?: string; hooks?: HookEntry[]; [key: string]: unknown }
interface HookConfig { hooks?: Record<string, HookGroup[]>; [key: string]: unknown }

const hosts: Host[] = ['claude', 'codex', 'opencode'];
const events = ['SessionStart', 'UserPromptSubmit', 'PreToolUse'] as const;
const claudeSettingsRelative = '.claude/settings.json';
const codexHooksRelative = '.codex/hooks.json';
const codexConfigRelative = '.codex/config.toml';
const opencodePluginRelative = '.config/opencode/plugins/ai-workflow-sync.js';
const opencodeUserPluginRelative = '.config/opencode/plugins/user.js';
const legacyOpencodeSkillRelative = '.config/opencode/skills/sync-ai-workflow/SKILL.md';

const cliPath = packagePath('dist', 'cli.js');
function expectedCommand(host: Host): string { return `"${process.execPath}" "${cliPath}" sync-hook --host ${host}`; }

const userClaudeGroup = { matcher: 'Bash', hooks: [{ type: 'command', command: 'echo user-claude' }] };
const claudeUserSettings = {
  model: 'opus',
  permissions: { allow: ['Bash'] },
  hooks: { PreToolUse: [userClaudeGroup] },
};
const userCodexGroup = { matcher: 'Bash', hooks: [{ type: 'command', command: 'echo user-codex' }] };
const codexUserHooks = { hooks: { PreToolUse: [userCodexGroup] } };
const userPluginBytes = 'export const userPlugin = true;\n';

const homes: string[] = [];
afterEach(async () => {
  fault.armed = false;
  fault.target = '';
  fault.after = false;
  await Promise.all(homes.splice(0).map((home) => rm(home, { recursive: true, force: true })));
});

async function homeWithSpace(): Promise<string> {
  // A space in the root proves path-sensitive configuration keeps working.
  const home = await temporary('ai-workflow hook home ');
  homes.push(home);
  return home;
}

async function readJsonFile<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, 'utf8')) as T;
}

async function writeAt(home: string, relativePath: string, contents: string): Promise<void> {
  const path = join(home, relativePath);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, contents);
}

/** Full fixture state: every file digest plus every directory, so empty dirs are compared too. */
async function treeState(root: string): Promise<string[]> {
  const entries: string[] = [];
  async function walk(directory: string, prefix: string): Promise<void> {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const relativePath = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        entries.push(`d ${relativePath}`);
        await walk(join(directory, entry.name), relativePath);
      } else if (entry.isSymbolicLink()) {
        entries.push(`l ${relativePath}`);
      } else if (entry.isFile()) {
        entries.push(`f ${relativePath} ${createHash('sha256').update(await readFile(join(directory, entry.name))).digest('hex')}`);
      }
    }
  }
  await walk(root, '');
  return entries.sort();
}

const userGlobalInstructionBytes = '# User global instruction\n\nIndependent user bytes.\n';
const userOpencodeAgentBytes = '# User opencode agent\n\nIndependent agent bytes.\n';
const userOpencodeSkillBytes = '# User opencode skill\n\nIndependent skill bytes.\n';

/** Pre-existing user native configs, global instructions and OpenCode plugin/agent/skill bytes. */
async function seedUserState(home: string): Promise<void> {
  await writeAt(home, claudeSettingsRelative, `${JSON.stringify(claudeUserSettings, null, 2)}\n`);
  await writeAt(home, codexHooksRelative, `${JSON.stringify(codexUserHooks, null, 2)}\n`);
  await writeAt(home, opencodeUserPluginRelative, userPluginBytes);
  await writeAt(home, '.config/opencode/agents/user-agent.md', userOpencodeAgentBytes);
  await writeAt(home, '.config/opencode/skills/user-skill/SKILL.md', userOpencodeSkillBytes);
  await writeAt(home, '.claude/CLAUDE.md', userGlobalInstructionBytes);
  await writeAt(home, '.codex/AGENTS.md', userGlobalInstructionBytes);
}

function ownedCommands(config: HookConfig, host: Host): Array<{ event: string; group: HookGroup; entry: HookEntry }> {
  const owned: Array<{ event: string; group: HookGroup; entry: HookEntry }> = [];
  for (const [event, groups] of Object.entries(config.hooks ?? {})) {
    for (const group of groups ?? []) {
      for (const entry of group.hooks ?? []) {
        if (typeof entry.command === 'string' && entry.command.includes(`sync-hook --host ${host}`)) owned.push({ event, group, entry });
      }
    }
  }
  return owned;
}

function isOwnedGroup(group: HookGroup, host: Host): boolean {
  return (group.hooks ?? []).some((entry) => typeof entry.command === 'string' && entry.command.includes(`sync-hook --host ${host}`));
}

/** Simulate a user inserting a new unrelated group immediately before the owned one. */
function insertUserGroupBeforeOwned(config: HookConfig, host: Host, event: string, inserted: HookGroup): void {
  const groups = config.hooks?.[event];
  if (!groups) throw new Error(`missing hook event: ${host} ${event}`);
  const index = groups.findIndex((group) => isOwnedGroup(group, host));
  if (index === -1) throw new Error(`owned group not found: ${host} ${event}`);
  groups.splice(index, 0, inserted);
}

/** Simulate a user moving the unchanged owned group to another position within one event. */
function moveOwnedGroupToFront(config: HookConfig, host: Host, event: string): void {
  const groups = config.hooks?.[event];
  if (!groups) throw new Error(`missing hook event: ${host} ${event}`);
  const index = groups.findIndex((group) => isOwnedGroup(group, host));
  if (index === -1) throw new Error(`owned group not found: ${host} ${event}`);
  const [owned] = groups.splice(index, 1);
  groups.unshift(owned!);
}

describe('native synchronization deployment lifecycle', () => {
  it('recognizes a Claude shared-directory link without reporting a shadow skill', async () => {
    const home = await homeWithSpace();
    await mkdir(join(home, '.agents/skills'), { recursive: true });
    await mkdir(join(home, '.claude'), { recursive: true });
    await symlink('../.agents/skills', join(home, '.claude/skills'));

    for (let pass = 0; pass < 2; pass += 1) {
      const report = await install(hosts, { home, opencodeVersion: 'v1' });
      for (const entry of report.synchronization ?? []) {
        expect(entry.warnings.some((warning) => /host-scoped.*skill/i.test(warning))).toBe(false);
      }
      expect(await realpath(join(home, '.claude/skills'))).toBe(await realpath(join(home, '.agents/skills')));
      expect(await exists(join(home, '.agents/skills/worker/SKILL.md'))).toBe(true);
      expect(await exists(join(home, '.codex/skills'))).toBe(false);
      expect(await exists(join(home, '.config/opencode/skills'))).toBe(false);
      expect(await exists(join(home, '.agents/skills/.backups'))).toBe(false);
    }
  });

  it('AC-012/AC-013 installs one shared native entry per host additively and uninstalls only owned entries', async () => {
    const home = await homeWithSpace();
    expect(home.includes(' ')).toBe(true);
    await writeAt(home, claudeSettingsRelative, `${JSON.stringify(claudeUserSettings, null, 2)}\n`);
    await writeAt(home, codexHooksRelative, `${JSON.stringify(codexUserHooks, null, 2)}\n`);
    await writeAt(home, opencodeUserPluginRelative, userPluginBytes);

    const report = await install(hosts, { home, opencodeVersion: 'v1' }) as InstallResult;

    // Frozen truthful enablement report.
    expect(report.synchronization, 'install must report per-host synchronization state').toBeDefined();
    const byHost = new Map(report.synchronization!.map((entry) => [entry.host, entry]));
    expect(byHost.get('claude')?.status).toBe('installed');
    expect(byHost.get('claude')?.active).toBe(false);
    expect(byHost.get('codex')?.status).toBe('trust_required');
    expect(byHost.get('codex')?.active).toBe(false);
    expect(byHost.get('opencode')?.status).toBe('restart_required');
    expect(byHost.get('opencode')?.active).toBe(false);
    for (const host of hosts) expect(Array.isArray(byHost.get(host)?.warnings)).toBe(true);

    // Claude: one owned entry per event, exact shared-local-CLI command, no unsupported ids.
    const claude = await readJsonFile<HookConfig>(join(home, claudeSettingsRelative));
    for (const event of events) {
      const owned = ownedCommands(claude, 'claude').filter((item) => item.event === event);
      expect(owned.length, `claude ${event}`).toBe(1);
      expect(owned[0]!.entry.type).toBe('command');
      expect(owned[0]!.entry.command).toBe(expectedCommand('claude'));
      expect(Object.prototype.hasOwnProperty.call(owned[0]!.entry, 'id')).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(owned[0]!.group, 'id')).toBe(false);
    }

    // Codex: same nested shape and shared command.
    const codex = await readJsonFile<HookConfig>(join(home, codexHooksRelative));
    for (const event of events) {
      const owned = ownedCommands(codex, 'codex').filter((item) => item.event === event);
      expect(owned.length, `codex ${event}`).toBe(1);
      expect(owned[0]!.entry.type).toBe('command');
      expect(owned[0]!.entry.command).toBe(expectedCommand('codex'));
      expect(Object.prototype.hasOwnProperty.call(owned[0]!.entry, 'id')).toBe(false);
    }

    // OpenCode: the owned plugin file appears and uses the shared entry.
    expect(await exists(join(home, opencodePluginRelative))).toBe(true);
    expect(await readFile(join(home, opencodePluginRelative), 'utf8')).toContain('sync-hook');

    // Existing user groups/data survive byte-for-byte / structurally.
    expect(claude.model).toBe('opus');
    expect(claude.permissions).toEqual({ allow: ['Bash'] });
    expect(claude.hooks?.PreToolUse ?? []).toEqual(expect.arrayContaining([userClaudeGroup]));
    expect(codex.hooks?.PreToolUse ?? []).toEqual(expect.arrayContaining([userCodexGroup]));
    expect(await readFile(join(home, opencodeUserPluginRelative), 'utf8')).toBe(userPluginBytes);

    // Reinstall is idempotent: no duplicated owned entries and no user changes.
    const claudeOwnedBefore = ownedCommands(claude, 'claude').length;
    const codexOwnedBefore = ownedCommands(codex, 'codex').length;
    await install(hosts, { home, opencodeVersion: 'v1' });
    const claudeAgain = await readJsonFile<HookConfig>(join(home, claudeSettingsRelative));
    const codexAgain = await readJsonFile<HookConfig>(join(home, codexHooksRelative));
    expect(ownedCommands(claudeAgain, 'claude').length).toBe(claudeOwnedBefore);
    expect(ownedCommands(codexAgain, 'codex').length).toBe(codexOwnedBefore);
    for (const event of events) {
      expect(ownedCommands(claudeAgain, 'claude').filter((item) => item.event === event).length).toBe(1);
      expect(ownedCommands(codexAgain, 'codex').filter((item) => item.event === event).length).toBe(1);
    }
    expect(await readFile(join(home, opencodeUserPluginRelative), 'utf8')).toBe(userPluginBytes);

    // Uninstall removes only owned entries; user settings and plugins remain.
    await uninstall(hosts, { home });
    const claudeRemoved = await readJsonFile<HookConfig>(join(home, claudeSettingsRelative));
    const codexRemoved = await readJsonFile<HookConfig>(join(home, codexHooksRelative));
    expect(ownedCommands(claudeRemoved, 'claude')).toEqual([]);
    expect(ownedCommands(codexRemoved, 'codex')).toEqual([]);
    expect(claudeRemoved.model).toBe('opus');
    expect(claudeRemoved.permissions).toEqual({ allow: ['Bash'] });
    expect(claudeRemoved.hooks?.PreToolUse ?? []).toEqual(expect.arrayContaining([userClaudeGroup]));
    expect(codexRemoved.hooks?.PreToolUse ?? []).toEqual(expect.arrayContaining([userCodexGroup]));
    expect(await exists(join(home, opencodePluginRelative))).toBe(false);
    expect(await readFile(join(home, opencodeUserPluginRelative), 'utf8')).toBe(userPluginBytes);
  });

  it('AC-013 reports disabled native config and an unowned shadow skill without overriding them', async () => {
    const home = await homeWithSpace();
    await writeAt(home, claudeSettingsRelative, `${JSON.stringify({ disableAllHooks: true, model: 'sonnet' }, null, 2)}\n`);
    const codexConfigBytes = '[features]\nhooks = false\n';
    await writeAt(home, codexConfigRelative, codexConfigBytes);
    const legacyBytes = '# sync-ai-workflow\n\nLegacy skill that copies whole templates.\n';
    await writeAt(home, legacyOpencodeSkillRelative, legacyBytes);

    const report = await install(hosts, { home, opencodeVersion: 'v1' }) as InstallResult;
    const byHost = new Map((report.synchronization ?? []).map((entry) => [entry.host, entry]));

    expect(byHost.get('claude')?.status).toBe('disabled');
    expect(byHost.get('claude')?.active).toBe(false);
    expect(byHost.get('codex')?.status).toBe('disabled');
    expect(byHost.get('codex')?.active).toBe(false);
    const opencode = byHost.get('opencode');
    expect(opencode).toBeDefined();
    expect((opencode?.warnings ?? []).some((warning) => warning.includes(legacyOpencodeSkillRelative))).toBe(true);
    expect(opencode?.active).toBe(false);

    // No override or blind deletion: disabled flags and the unowned skill stay intact.
    const claude = await readJsonFile<Record<string, unknown>>(join(home, claudeSettingsRelative));
    expect(claude.disableAllHooks).toBe(true);
    expect(claude.model).toBe('sonnet');
    expect(await readFile(join(home, codexConfigRelative), 'utf8')).toBe(codexConfigBytes);
    expect(await readFile(join(home, legacyOpencodeSkillRelative), 'utf8')).toBe(legacyBytes);
  });

  it('AC-012 refreshes and removes uniquely owned groups after the user shifts their position', async () => {
    const home = await homeWithSpace();
    await writeAt(home, claudeSettingsRelative, `${JSON.stringify(claudeUserSettings, null, 2)}\n`);
    await writeAt(home, codexHooksRelative, `${JSON.stringify(codexUserHooks, null, 2)}\n`);
    await install(['claude', 'codex'], { home, opencodeVersion: 'v1' });

    // The user edits their own native config: inserts new unrelated groups before the
    // owned PreToolUse/UserPromptSubmit groups and moves the owned group in one event.
    const insertedClaude = { matcher: 'Write', hooks: [{ type: 'command', command: 'echo user-inserted-claude' }] };
    const insertedClaudePrompt = { hooks: [{ type: 'command', command: 'echo user-inserted-prompt' }] };
    const insertedCodexPrompt = { hooks: [{ type: 'command', command: 'echo user-inserted-codex-prompt' }] };
    const claudeConfig = await readJsonFile<HookConfig>(join(home, claudeSettingsRelative));
    insertUserGroupBeforeOwned(claudeConfig, 'claude', 'PreToolUse', insertedClaude);
    insertUserGroupBeforeOwned(claudeConfig, 'claude', 'UserPromptSubmit', insertedClaudePrompt);
    await writeFile(join(home, claudeSettingsRelative), `${JSON.stringify(claudeConfig, null, 2)}\n`);
    const codexConfig = await readJsonFile<HookConfig>(join(home, codexHooksRelative));
    moveOwnedGroupToFront(codexConfig, 'codex', 'PreToolUse');
    insertUserGroupBeforeOwned(codexConfig, 'codex', 'UserPromptSubmit', insertedCodexPrompt);
    await writeFile(join(home, codexHooksRelative), `${JSON.stringify(codexConfig, null, 2)}\n`);

    // Reinstall must find the moved-but-unchanged owned groups without duplicating them
    // and without degrading a normal host to an attention result.
    const report = await install(['claude', 'codex'], { home, opencodeVersion: 'v1' }) as InstallResult;
    const byHost = new Map((report.synchronization ?? []).map((entry) => [entry.host, entry]));
    expect(byHost.get('claude')?.status).toBe('installed');
    expect(byHost.get('codex')?.status).toBe('trust_required');
    expect((byHost.get('claude')?.warnings ?? []).some((warning) => /modified owned/i.test(warning)), 'a merely moved owned group is not modified').toBe(false);
    expect((byHost.get('codex')?.warnings ?? []).some((warning) => /modified owned/i.test(warning)), 'a merely moved owned group is not modified').toBe(false);

    const claudeAfter = await readJsonFile<HookConfig>(join(home, claudeSettingsRelative));
    const codexAfter = await readJsonFile<HookConfig>(join(home, codexHooksRelative));
    for (const event of events) {
      expect(ownedCommands(claudeAfter, 'claude').filter((item) => item.event === event).length, `claude ${event}`).toBe(1);
      expect(ownedCommands(codexAfter, 'codex').filter((item) => item.event === event).length, `codex ${event}`).toBe(1);
    }
    for (const item of ownedCommands(claudeAfter, 'claude')) expect(item.entry.command).toBe(expectedCommand('claude'));
    for (const item of ownedCommands(codexAfter, 'codex')) expect(item.entry.command).toBe(expectedCommand('codex'));
    // Every unrelated user group and setting survives the reinstall.
    expect(claudeAfter.hooks?.PreToolUse ?? []).toEqual(expect.arrayContaining([userClaudeGroup, insertedClaude]));
    expect(claudeAfter.hooks?.UserPromptSubmit ?? []).toEqual(expect.arrayContaining([insertedClaudePrompt]));
    expect(codexAfter.hooks?.PreToolUse ?? []).toEqual(expect.arrayContaining([userCodexGroup]));
    expect(codexAfter.hooks?.UserPromptSubmit ?? []).toEqual(expect.arrayContaining([insertedCodexPrompt]));
    expect(claudeAfter.model).toBe('opus');
    expect(claudeAfter.permissions).toEqual({ allow: ['Bash'] });

    // Uninstall must remove the owned groups at their current position, not their old
    // array index, leaving every user group and the settings intact.
    await uninstall(['claude', 'codex'], { home });
    const claudeRemoved = await readJsonFile<HookConfig>(join(home, claudeSettingsRelative));
    const codexRemoved = await readJsonFile<HookConfig>(join(home, codexHooksRelative));
    expect(ownedCommands(claudeRemoved, 'claude')).toEqual([]);
    expect(ownedCommands(codexRemoved, 'codex')).toEqual([]);
    expect(claudeRemoved.hooks?.PreToolUse ?? []).toEqual(expect.arrayContaining([userClaudeGroup, insertedClaude]));
    expect(claudeRemoved.hooks?.UserPromptSubmit ?? []).toEqual(expect.arrayContaining([insertedClaudePrompt]));
    expect(codexRemoved.hooks?.PreToolUse ?? []).toEqual(expect.arrayContaining([userCodexGroup]));
    expect(codexRemoved.hooks?.UserPromptSubmit ?? []).toEqual(expect.arrayContaining([insertedCodexPrompt]));
    expect(claudeRemoved.model).toBe('opus');
    expect(claudeRemoved.permissions).toEqual({ allow: ['Bash'] });
  });

  it.each([false, true])('AC-012/REQ-006 restores the whole tree when the Codex native config publication fails (after rename: %s)', async (after) => {
    const home = await homeWithSpace();
    await seedUserState(home);
    const beforeTree = await treeState(home);

    // Hosts run claude then codex, so Claude's native config is already published when the
    // one-shot external rename fault hits .codex/hooks.json.
    fault.target = '.codex/hooks.json';
    fault.after = after;
    fault.armed = true;
    await expect(install(['claude', 'codex', 'opencode'], { home, opencodeVersion: 'v1' }))
      .rejects.toThrow(/\.codex[/\\]hooks\.json/);
    expect(fault.armed, 'the one-shot external fault is consumed').toBe(false);

    // The installer contract rejects, and the entire fixture tree (bytes and directories,
    // including invocation-created files/plugins/instructions and emptied directories) is
    // restored to its independent pre-install state.
    expect(await treeState(home)).toEqual(beforeTree);
    expect(await readFile(join(home, claudeSettingsRelative), 'utf8')).toBe(`${JSON.stringify(claudeUserSettings, null, 2)}\n`);
    expect(await readFile(join(home, codexHooksRelative), 'utf8')).toBe(`${JSON.stringify(codexUserHooks, null, 2)}\n`);
    expect(await readFile(join(home, '.claude/CLAUDE.md'), 'utf8')).toBe(userGlobalInstructionBytes);
    expect(await readFile(join(home, '.codex/AGENTS.md'), 'utf8')).toBe(userGlobalInstructionBytes);
    expect(await readFile(join(home, opencodeUserPluginRelative), 'utf8')).toBe(userPluginBytes);
    expect(await readFile(join(home, '.config/opencode/agents/user-agent.md'), 'utf8')).toBe(userOpencodeAgentBytes);
    expect(await readFile(join(home, '.config/opencode/skills/user-skill/SKILL.md'), 'utf8')).toBe(userOpencodeSkillBytes);

    // Only invocation-created artifacts are gone; no own native config/plugin survives.
    expect(await exists(join(home, opencodePluginRelative))).toBe(false);
    expect(await exists(join(home, '.config/opencode/AGENTS.md'))).toBe(false);
    expect(await exists(join(home, '.agents'))).toBe(false);
  });
});

type ManifestView = Awaited<ReturnType<typeof uninstall>> & { sync_hooks?: Partial<Record<Host, unknown>> };

interface OwnershipClearCase {
  host: Host;
  kind: 'config' | 'plugin';
  expectedStatus: 'installed' | 'trust_required' | 'restart_required';
}

const ownershipClearCases: OwnershipClearCase[] = [
  { host: 'claude', kind: 'config', expectedStatus: 'installed' },
  { host: 'codex', kind: 'config', expectedStatus: 'trust_required' },
  { host: 'opencode', kind: 'plugin', expectedStatus: 'restart_required' },
];

function nativeConfigRelative(host: Host): string {
  if (host === 'claude') return claudeSettingsRelative;
  if (host === 'codex') return codexHooksRelative;
  return opencodePluginRelative;
}

function insertedUserGroup(host: Host): HookGroup {
  return { matcher: 'Write', hooks: [{ type: 'command', command: `echo user-inserted-${host}` }] };
}

describe('native synchronization deployment ownership lifecycle', () => {
  it.each(ownershipClearCases)('AC-012: $host uninstall clears native ownership so a later install is not a ghost ($kind)', async (testCase) => {
    const home = await homeWithSpace();
    if (testCase.host === 'claude') await writeAt(home, claudeSettingsRelative, `${JSON.stringify(claudeUserSettings, null, 2)}\n`);
    else if (testCase.host === 'codex') await writeAt(home, codexHooksRelative, `${JSON.stringify(codexUserHooks, null, 2)}\n`);
    else await writeAt(home, opencodeUserPluginRelative, userPluginBytes);

    await install([testCase.host], { home, opencodeVersion: 'v1' });

    // Public positions of the owned groups, read from the installed native config.
    const oldPositions: Record<string, number> = {};
    if (testCase.kind === 'config') {
      const installed = await readJsonFile<HookConfig>(join(home, nativeConfigRelative(testCase.host)));
      for (const event of events) oldPositions[event] = (installed.hooks?.[event] ?? []).findIndex((group) => isOwnedGroup(group, testCase.host));
    }

    const uninstalled = await uninstall([testCase.host], { home }) as ManifestView;

    // The public returned ownership metadata must be clear after uninstall: no ghost record
    // that a later install could mistake for a still-owned (possibly modified) registration.
    expect(uninstalled.sync_hooks?.[testCase.host], `${testCase.host} ownership must be cleared on uninstall`).toBeUndefined();

    if (testCase.kind === 'config') {
      // The user inserts a NEW unrelated group at the OLD owned position in every event.
      const config = await readJsonFile<HookConfig>(join(home, nativeConfigRelative(testCase.host)));
      for (const event of events) {
        const groups = config.hooks?.[event] ?? [];
        const at = Math.min(Math.max(oldPositions[event] ?? 0, 0), groups.length);
        groups.splice(at, 0, insertedUserGroup(testCase.host));
        config.hooks = { ...(config.hooks ?? {}), [event]: groups };
      }
      await writeFile(join(home, nativeConfigRelative(testCase.host)), `${JSON.stringify(config, null, 2)}\n`);

      // With ownership cleared, the reinstall is a clean fresh adoption, not a ghost resurrection.
      const reinstalled = await install([testCase.host], { home, opencodeVersion: 'v1' }) as InstallResult;
      const report = (reinstalled.synchronization ?? []).find((entry) => entry.host === testCase.host);
      expect(report?.status, `${testCase.host} reinstall must not be a ghost attention result`).toBe(testCase.expectedStatus);
      expect(report?.active).toBe(false);

      const after = await readJsonFile<HookConfig>(join(home, nativeConfigRelative(testCase.host)));
      for (const event of events) {
        expect(ownedCommands(after, testCase.host).filter((item) => item.event === event).length, `${testCase.host} ${event}`).toBe(1);
        expect(after.hooks?.[event] ?? []).toEqual(expect.arrayContaining([insertedUserGroup(testCase.host)]));
      }
      if (testCase.host === 'claude') {
        expect(after.model).toBe('opus');
        expect(after.permissions).toEqual({ allow: ['Bash'] });
        expect(after.hooks?.PreToolUse ?? []).toEqual(expect.arrayContaining([userClaudeGroup]));
      } else {
        expect(after.hooks?.PreToolUse ?? []).toEqual(expect.arrayContaining([userCodexGroup]));
      }
    } else {
      // OpenCode: the owned plugin was removed, and the reinstall recreates it cleanly.
      expect(await exists(join(home, opencodePluginRelative))).toBe(false);
      const reinstalled = await install([testCase.host], { home, opencodeVersion: 'v1' }) as InstallResult;
      const report = (reinstalled.synchronization ?? []).find((entry) => entry.host === testCase.host);
      expect(report?.status).toBe(testCase.expectedStatus);
      expect(report?.active).toBe(false);
      expect(await exists(join(home, opencodePluginRelative))).toBe(true);
      expect(await readFile(join(home, opencodeUserPluginRelative), 'utf8')).toBe(userPluginBytes);
    }
  });
});

/**
 * OpenCode v2.2.6 requires every plugin module to export a default definition carrying an
 * `id` and a `setup` effect. Installing for `opencodeVersion: 'v2'` must therefore publish a
 * V2 definition whose setup registers the session and tool hooks, while `v1` keeps the named
 * `AiWorkflowSyncPlugin` factory that older OpenCode loads.
 */
describe('opencode v2 plugin definition installation', () => {
  it('installs a V2 default plugin definition with setup registrations and preserves the V1 named export', async () => {
    const v2Home = await homeWithSpace();
    await install(['opencode'], { home: v2Home, opencodeVersion: 'v2' });

    const v2 = await import(pathToFileURL(join(v2Home, opencodePluginRelative)).href) as {
      default?: { id?: unknown; setup?: (context: unknown) => Promise<unknown> };
    };
    expect(v2.default, 'the installed V2 plugin must export a default definition').toBeDefined();
    expect(v2.default?.id, 'the V2 definition must carry a non-empty string id').toEqual(expect.any(String));
    expect((v2.default?.id as string).length).toBeGreaterThan(0);
    expect(typeof v2.default?.setup, 'the V2 definition must carry a setup function').toBe('function');

    const v2Source = await readFile(join(v2Home, opencodePluginRelative), 'utf8');
    expect(v2Source, 'the V2 plugin must relocate a session whose worktree directory disappeared').toContain('mainWorktreeRoot');
    expect(v2Source, 'the V2 plugin must detect commands that remove the current worktree').toContain('removesSessionWorktree');
    expect(v2Source, 'the V2 plugin must exempt missing session directories').toContain('session_directory_missing');

    // Record every hook the V2 setup effect registers on the host context.
    const registrations = new Map<string, Function>();
    const fakeContext = {
      session: {
        get: async () => null,
        hook: async (name: string, callback: Function) => { registrations.set(`session.${name}`, callback); return { dispose: async () => {} }; },
      },
      tool: {
        hook: async (name: string, callback: Function) => { registrations.set(`tool.${name}`, callback); return { dispose: async () => {} }; },
      },
      event: { subscribe: async function* () {} },
    };
    await v2.default!.setup!(fakeContext);

    expect(
      [...registrations.keys()].sort(),
      'the V2 setup must register exactly the session and tool synchronization hooks',
    ).toEqual(['session.context', 'session.prompt', 'tool.execute.after', 'tool.execute.before'].sort());
    for (const [name, callback] of registrations) expect(typeof callback, `${name} callback`).toBe('function');

    // A V1 install keeps the named factory export that older OpenCode loads.
    const v1Home = await homeWithSpace();
    await install(['opencode'], { home: v1Home, opencodeVersion: 'v1' });
    const v1 = await import(pathToFileURL(join(v1Home, opencodePluginRelative)).href) as { AiWorkflowSyncPlugin?: unknown };
    expect(typeof v1.AiWorkflowSyncPlugin, 'the V1 plugin keeps its named AiWorkflowSyncPlugin function').toBe('function');
  });
});

// --- Antigravity: shared skills manifest, contract block and named sync hook ----------
const antigravity = 'antigravity' as Host;
const agSkillsRelative = '.gemini/config/skills.json';
const agHooksRelative = '.gemini/config/hooks.json';
const agAgentsRelative = '.gemini/AGENTS.md';
const agManifestRelative = '.config/ai-workflow/install-manifest.json';
const contractBegin = '<!-- ai-workflow:begin -->';
const contractEnd = '<!-- ai-workflow:end -->';
const managedIncludeOnly = ['agent-text-audit', 'architecture-refactor', 'deep-research', 'git-message', 'setup-ai-workflow', 'switch-profile', 'sync-ai-workflow', 'worker'];

interface SkillEntry { path?: string; include_only?: string[]; [key: string]: unknown }
interface SkillsFile { entries: SkillEntry[]; inherits?: unknown; [key: string]: unknown }
interface HooksFile { _otty?: unknown; 'ai-workflow-sync'?: Record<string, unknown>; [key: string]: unknown }
interface SkillsOwnership { path: string; entry: SkillEntry; created: boolean }
interface AgManifest {
  skills_manifests?: Partial<Record<string, SkillsOwnership>>;
  sync_hooks?: Partial<Record<string, unknown>>;
  synchronization?: SynchronizationReport[];
  skipped?: string[];
  [key: string]: unknown;
}

function syncEntry(report: InstallResult, host: Host): SynchronizationReport | undefined {
  return (report.synchronization ?? []).find((entry) => entry.host === host);
}
async function agManifest(home: string): Promise<AgManifest> {
  return readJsonFile<AgManifest>(join(home, agManifestRelative));
}

describe('Antigravity shared skills.json manifest lifecycle', () => {
  it('AC-003 installs one absolute owned entry additively, is idempotent and uninstalls only that entry', async () => {
    const home = await homeWithSpace();
    const userSkills: SkillsFile = {
      version: 2,
      entries: [{ path: '/user/custom/skills', include_only: ['alpha'] }],
      inherits: ['/user/base'],
      note: 'keep me',
    };
    await writeAt(home, agSkillsRelative, `${JSON.stringify(userSkills, null, 2)}\n`);

    await install([antigravity], { home });
    const first = await readJsonFile<SkillsFile>(join(home, agSkillsRelative));
    const owned = first.entries.filter((entry) => entry.path === join(home, '.agents/skills'));
    expect(owned).toHaveLength(1);
    expect(owned[0]!.include_only).toEqual(managedIncludeOnly);
    expect(first.entries.some((entry) => typeof entry.path === 'string' && entry.path.startsWith('~'))).toBe(false);
    expect(first.version).toBe(2);
    expect(first.inherits).toEqual(['/user/base']);
    expect(first.note).toBe('keep me');
    expect(first.entries).toEqual(expect.arrayContaining([{ path: '/user/custom/skills', include_only: ['alpha'] }]));
    expect(await exists(join(home, '.gemini/config/skills'))).toBe(false);
    expect(await exists(join(home, '.gemini/skills'))).toBe(false);
    expect(await exists(join(home, '.gemini/antigravity-cli/skills'))).toBe(false);
    const record = (await agManifest(home)).skills_manifests?.antigravity;
    expect(record).toEqual(expect.objectContaining({ created: false }));
    expect(record?.entry.include_only).toEqual(managedIncludeOnly);

    await install([antigravity], { home });
    const second = await readJsonFile<SkillsFile>(join(home, agSkillsRelative));
    expect(second.entries.filter((entry) => entry.path === join(home, '.agents/skills'))).toHaveLength(1);

    const removed = await uninstall([antigravity], { home }) as unknown as AgManifest;
    const after = await readJsonFile<SkillsFile>(join(home, agSkillsRelative));
    expect(after.entries.some((entry) => entry.path === join(home, '.agents/skills'))).toBe(false);
    expect(after.version).toBe(2);
    expect(after.inherits).toEqual(['/user/base']);
    expect(after.note).toBe('keep me');
    expect(after.entries).toEqual([{ path: '/user/custom/skills', include_only: ['alpha'] }]);
    expect(removed.skipped ?? []).not.toContain(agSkillsRelative);
    expect((await agManifest(home)).skills_manifests?.antigravity).toBeUndefined();
  });

  it('AC-003 deletes a created skills.json when removing the owned entry leaves only empty entries', async () => {
    const home = await homeWithSpace();
    expect(await exists(join(home, agSkillsRelative))).toBe(false);
    await install([antigravity], { home });
    const created = await readJsonFile<SkillsFile>(join(home, agSkillsRelative));
    expect(created.entries.filter((entry) => entry.path === join(home, '.agents/skills'))).toHaveLength(1);
    expect(Object.keys(created).sort()).toEqual(['entries']);
    expect((await agManifest(home)).skills_manifests?.antigravity?.created).toBe(true);

    await uninstall([antigravity], { home });
    expect(await exists(join(home, agSkillsRelative))).toBe(false);
    expect((await agManifest(home)).skills_manifests?.antigravity).toBeUndefined();
  });

  it('AC-003 preserves an unowned absolute-path entry without claiming ownership', async () => {
    const home = await homeWithSpace();
    const skills: SkillsFile = { entries: [{ path: join(home, '.agents/skills'), include_only: ['only-user-skill'] }], inherits: [] };
    const before = `${JSON.stringify(skills, null, 2)}\n`;
    await writeAt(home, agSkillsRelative, before);

    const installed = await install([antigravity], { home }) as InstallResult;
    expect(installed.skipped ?? []).toContain(agSkillsRelative);
    expect(await readFile(join(home, agSkillsRelative), 'utf8')).toBe(before);
    expect((await agManifest(home)).skills_manifests?.antigravity).toBeUndefined();

    const removed = await uninstall([antigravity], { home }) as unknown as AgManifest;
    expect(await readFile(join(home, agSkillsRelative), 'utf8')).toBe(before);
    expect(removed.skipped ?? []).not.toContain(agSkillsRelative);
    expect((await agManifest(home)).skills_manifests?.antigravity).toBeUndefined();
  });

  it('AC-003 preserves a hand-modified owned entry on reinstall and uninstall', async () => {
    const home = await homeWithSpace();
    await install([antigravity], { home });
    const skills = await readJsonFile<SkillsFile>(join(home, agSkillsRelative));
    skills.entries = [{ path: join(home, '.agents/skills'), include_only: ['user-tweaked'] }];
    const modified = `${JSON.stringify(skills, null, 2)}\n`;
    await writeFile(join(home, agSkillsRelative), modified);

    const reinstalled = await install([antigravity], { home }) as InstallResult;
    expect(reinstalled.skipped ?? []).toContain(agSkillsRelative);
    expect(await readFile(join(home, agSkillsRelative), 'utf8')).toBe(modified);
    expect((await agManifest(home)).skills_manifests?.antigravity).toBeDefined();

    const removed = await uninstall([antigravity], { home }) as unknown as AgManifest;
    expect(await readFile(join(home, agSkillsRelative), 'utf8')).toBe(modified);
    expect(removed.skipped ?? []).toContain(agSkillsRelative);
    expect((await agManifest(home)).skills_manifests?.antigravity).toBeDefined();
  });
});

describe('Antigravity contract block and named synchronization hook', () => {
  it('AC-005 manages one contract block and one named hook additively, then removes only owned changes', async () => {
    const home = await homeWithSpace();
    const userProse = '# User global instructions\n\nIndependent prose.\n';
    await writeAt(home, agAgentsRelative, userProse);
    await writeAt(home, '.gemini/GEMINI.md', 'user gemini bytes\n');
    await writeAt(home, agHooksRelative, `${JSON.stringify({ _otty: { scale: 1 }, custom: 'keep' }, null, 2)}\n`);
    const geminiBefore = await readFile(join(home, '.gemini/GEMINI.md'), 'utf8');

    for (let pass = 0; pass < 2; pass += 1) {
      const report = await install([antigravity], { home }) as InstallResult;
      const entry = syncEntry(report, antigravity);
      expect(entry, 'antigravity synchronization report').toBeDefined();
      expect(entry!.status).toBe('installed');
      expect(entry!.active).toBe(false);
      expect(entry!.warnings.some((w) => /session/i.test(w) && /verified/i.test(w))).toBe(true);

      const agents = await readFile(join(home, agAgentsRelative), 'utf8');
      expect(agents.split(contractBegin)).toHaveLength(2);
      expect(agents.split(contractEnd)).toHaveLength(2);
      expect(agents.startsWith(userProse)).toBe(true);

      const hooks = await readJsonFile<HooksFile>(join(home, agHooksRelative));
      expect(hooks._otty).toEqual({ scale: 1 });
      expect(hooks.custom).toBe('keep');
      const named = hooks['ai-workflow-sync'];
      expect(named).toBeDefined();
      expect(named).not.toHaveProperty('enabled');
      expect(Object.keys(named!).sort()).toEqual(['PreInvocation', 'PreToolUse', 'SessionStart']);
      for (const event of ['SessionStart', 'PreInvocation'] as const) {
        const group = named![event] as Array<Record<string, unknown>>;
        expect(Array.isArray(group)).toBe(true);
        expect(group).toHaveLength(1);
        expect(group[0]!.type).toBe('command');
        expect(typeof group[0]!.command).toBe('string');
        expect((group[0]!.command as string).endsWith('sync-hook --host antigravity')).toBe(true);
        expect(group[0]!).not.toHaveProperty('matcher');
        expect(group[0]!).not.toHaveProperty('hooks');
      }
      const preToolUse = named!.PreToolUse as Array<Record<string, unknown>>;
      expect(preToolUse).toHaveLength(1);
      expect(preToolUse[0]!.matcher).toBe('*');
      const nested = preToolUse[0]!.hooks as Array<Record<string, unknown>>;
      expect(nested).toHaveLength(1);
      expect(nested[0]!.type).toBe('command');
      expect((nested[0]!.command as string).endsWith('sync-hook --host antigravity')).toBe(true);
      expect(await readFile(join(home, '.gemini/GEMINI.md'), 'utf8')).toBe(geminiBefore);
    }

    await uninstall([antigravity], { home });
    expect(await readFile(join(home, agAgentsRelative), 'utf8')).toBe(`${userProse}\n`);
    expect(await readFile(join(home, '.gemini/GEMINI.md'), 'utf8')).toBe(geminiBefore);
    const afterHooks = await readJsonFile<HooksFile>(join(home, agHooksRelative));
    expect(afterHooks['ai-workflow-sync']).toBeUndefined();
    expect(afterHooks._otty).toEqual({ scale: 1 });
    expect(afterHooks.custom).toBe('keep');
    expect((await agManifest(home)).sync_hooks?.antigravity).toBeUndefined();
  });

  it('AC-005 creates hooks.json on install and deletes it when the owned key removal leaves it empty', async () => {
    const home = await homeWithSpace();
    expect(await exists(join(home, agHooksRelative))).toBe(false);
    await install([antigravity], { home });
    expect(Object.keys(await readJsonFile<HooksFile>(join(home, agHooksRelative)))).toEqual(['ai-workflow-sync']);
    expect((await agManifest(home)).sync_hooks?.antigravity).toBeDefined();

    await uninstall([antigravity], { home });
    expect(await exists(join(home, agHooksRelative))).toBe(false);
    expect((await agManifest(home)).sync_hooks?.antigravity).toBeUndefined();
  });

  it('AC-006 reports a pre-existing disabled unowned hook without touching it or claiming ownership', async () => {
    const home = await homeWithSpace();
    const before = `${JSON.stringify({ 'ai-workflow-sync': { enabled: false, note: 'user disabled' }, _otty: true }, null, 2)}\n`;
    await writeAt(home, agHooksRelative, before);

    const installed = await install([antigravity], { home }) as InstallResult;
    expect(syncEntry(installed, antigravity)?.status).toBe('disabled');
    expect(syncEntry(installed, antigravity)?.active).toBe(false);
    expect(await readFile(join(home, agHooksRelative), 'utf8')).toBe(before);
    expect(installed.skipped ?? []).not.toContain(agHooksRelative);
    expect((await agManifest(home)).sync_hooks?.antigravity).toBeUndefined();

    const removed = await uninstall([antigravity], { home }) as unknown as AgManifest;
    expect(await readFile(join(home, agHooksRelative), 'utf8')).toBe(before);
    expect(removed.skipped ?? []).not.toContain(agHooksRelative);
    expect((await agManifest(home)).sync_hooks?.antigravity).toBeUndefined();
  });

  it('AC-006 keeps ownership but reports disabled when the user disables an owned hook', async () => {
    const home = await homeWithSpace();
    await install([antigravity], { home });
    const hooks = await readJsonFile<HooksFile>(join(home, agHooksRelative));
    hooks['ai-workflow-sync'] = { ...(hooks['ai-workflow-sync'] ?? {}), enabled: false };
    const modified = `${JSON.stringify(hooks, null, 2)}\n`;
    await writeFile(join(home, agHooksRelative), modified);

    const installed = await install([antigravity], { home }) as InstallResult;
    expect(syncEntry(installed, antigravity)?.status).toBe('disabled');
    expect(syncEntry(installed, antigravity)?.active).toBe(false);
    expect(await readFile(join(home, agHooksRelative), 'utf8')).toBe(modified);
    expect(installed.skipped ?? []).not.toContain(agHooksRelative);
    expect((await agManifest(home)).sync_hooks?.antigravity).toBeDefined();

    const removed = await uninstall([antigravity], { home }) as unknown as AgManifest;
    expect(await readFile(join(home, agHooksRelative), 'utf8')).toBe(modified);
    expect(removed.skipped ?? []).toContain(agHooksRelative);
    expect((await agManifest(home)).sync_hooks?.antigravity).toBeDefined();
  });

  it('AC-006 preserves an unowned enabled hook as needs_attention without claiming ownership', async () => {
    const home = await homeWithSpace();
    const before = `${JSON.stringify({ 'ai-workflow-sync': { enabled: true, SessionStart: [{ type: 'command', command: 'echo user-owned' }] }, _otty: 1 }, null, 2)}\n`;
    await writeAt(home, agHooksRelative, before);

    const installed = await install([antigravity], { home }) as InstallResult;
    expect(syncEntry(installed, antigravity)?.status).toBe('needs_attention');
    expect(syncEntry(installed, antigravity)?.active).toBe(false);
    expect(await readFile(join(home, agHooksRelative), 'utf8')).toBe(before);
    expect(installed.skipped ?? []).toContain(agHooksRelative);
    expect((await agManifest(home)).sync_hooks?.antigravity).toBeUndefined();

    const removed = await uninstall([antigravity], { home }) as unknown as AgManifest;
    expect(await readFile(join(home, agHooksRelative), 'utf8')).toBe(before);
    expect(removed.skipped ?? []).not.toContain(agHooksRelative);
    expect((await agManifest(home)).sync_hooks?.antigravity).toBeUndefined();
  });

  it('AC-006 preserves a hand-modified owned hook as needs_attention and retains ownership', async () => {
    const home = await homeWithSpace();
    await install([antigravity], { home });
    const hooks = await readJsonFile<HooksFile>(join(home, agHooksRelative));
    const named = hooks['ai-workflow-sync']!;
    named.SessionStart = [{ type: 'command', command: 'echo hand-modified' }];
    named.enabled = true;
    const modified = `${JSON.stringify(hooks, null, 2)}\n`;
    await writeFile(join(home, agHooksRelative), modified);

    const installed = await install([antigravity], { home }) as InstallResult;
    expect(syncEntry(installed, antigravity)?.status).toBe('needs_attention');
    expect(syncEntry(installed, antigravity)?.active).toBe(false);
    expect(await readFile(join(home, agHooksRelative), 'utf8')).toBe(modified);
    expect(installed.skipped ?? []).toContain(agHooksRelative);
    expect((await agManifest(home)).sync_hooks?.antigravity).toBeDefined();

    const removed = await uninstall([antigravity], { home }) as unknown as AgManifest;
    expect(await readFile(join(home, agHooksRelative), 'utf8')).toBe(modified);
    expect(removed.skipped ?? []).toContain(agHooksRelative);
    expect((await agManifest(home)).sync_hooks?.antigravity).toBeDefined();
  });

  it('AC-006 warns for regular-file shadow skills but not a symlink to the shared skill', async () => {
    const home = await homeWithSpace();
    const shadows = [
      '.gemini/config/skills/sync-ai-workflow/SKILL.md',
      '.gemini/skills/sync-ai-workflow/SKILL.md',
      '.gemini/antigravity-cli/skills/sync-ai-workflow/SKILL.md',
    ];
    for (const path of shadows) await writeAt(home, path, `# shadow ${path}\n`);

    const installed = await install([antigravity], { home }) as InstallResult;
    const warnings = syncEntry(installed, antigravity)?.warnings ?? [];
    for (const path of shadows) {
      expect(warnings.some((w) => w.includes(path)), `warning names ${path}`).toBe(true);
      expect(await readFile(join(home, path), 'utf8')).toBe(`# shadow ${path}\n`);
    }

    const symlinkHome = await homeWithSpace();
    await install([antigravity], { home: symlinkHome });
    const link = join(symlinkHome, shadows[0]!);
    await mkdir(dirname(link), { recursive: true });
    await symlink(join(symlinkHome, '.agents/skills/sync-ai-workflow/SKILL.md'), link);
    const linked = await install([antigravity], { home: symlinkHome }) as InstallResult;
    const linkedWarnings = syncEntry(linked, antigravity)?.warnings ?? [];
    expect(linkedWarnings.some((w) => w.includes(shadows[0]!))).toBe(false);
  });
});
