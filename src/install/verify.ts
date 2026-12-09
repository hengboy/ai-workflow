import { lstat, readdir, readFile, realpath, stat } from 'node:fs/promises';
import { isAbsolute, dirname, join, relative, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { sha256 } from '../utils/hash.js';
import type { Host } from '../workflow/types.js';

export type InstallationCheckStatus = 'pass' | 'warn' | 'fail';

export interface InstallationCheck {
  id: string;
  status: InstallationCheckStatus;
  detail: string;
  recovery?: string;
}

export interface InstallationReport {
  home: string;
  valid: boolean;
  checks: InstallationCheck[];
}

interface ManifestFile { path: string; digest: string; kind: 'file' | 'directory' }
interface ContractRecord { path: string; digest: string; created: boolean }
interface SkillsManifestRecord { path: string; entry: Record<string, unknown>; created: boolean }
interface HookGroup { hooks: Array<{ type: 'command'; command: string }> }
interface HookRegistration { event: string; index: number; group: HookGroup }
type SynchronizationOwnership =
  | { kind: 'configuration'; path: string; entries: HookRegistration[] }
  | { kind: 'plugin'; path: string; digest: string }
  | { kind: 'named_hook'; path: string; key: string; spec: unknown; created: boolean };
interface InstallManifest {
  mode?: 'roles' | 'worker';
  skills?: ManifestFile[];
  hosts: Partial<Record<Host, ManifestFile[]>>;
  contracts?: Partial<Record<Host, ContractRecord>>;
  skills_manifests?: Partial<Record<Host, SkillsManifestRecord>>;
  sync_hooks?: Partial<Record<Host, SynchronizationOwnership>>;
}

const hosts: Host[] = ['codex', 'claude', 'opencode', 'antigravity'];
const manifestRelative = '.config/ai-workflow/install-manifest.json';
const sharedSkillsRelative = '.agents/skills';
const contractBegin = '<!-- ai-workflow:begin -->';
const contractEnd = '<!-- ai-workflow:end -->';
const hostSkillsLinks: Partial<Record<Host, string>> = {
  claude: '.claude/skills',
  codex: '.codex/skills',
  opencode: '.config/opencode/skills',
  antigravity: '.gemini/config/skills',
};

function check(id: string, status: InstallationCheckStatus, detail: string, recovery?: string): InstallationCheck {
  return { id, status, detail, ...(recovery === undefined ? {} : { recovery }) };
}

function installRecovery(home: string): string {
  return `ai-workflow install --host all --home "${home}"`;
}

function insideHome(home: string, path: string): boolean {
  const location = relative(home, path);
  return location !== '..' && !location.startsWith('../') && !isAbsolute(location);
}

function countOccurrences(haystack: string, needle: string): number {
  let count = 0;
  let index = haystack.indexOf(needle);
  while (index !== -1) {
    count += 1;
    index = haystack.indexOf(needle, index + needle.length);
  }
  return count;
}

function locateContractBlock(contents: string): { blockText: string } | undefined {
  if (countOccurrences(contents, contractBegin) !== 1 || countOccurrences(contents, contractEnd) !== 1) return undefined;
  const begin = contents.indexOf(contractBegin);
  const end = contents.indexOf(contractEnd);
  if (begin > end) return undefined;
  return { blockText: contents.slice(begin, end + contractEnd.length) };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function managedFilesShapeError(group: unknown): string | undefined {
  if (!Array.isArray(group)) return 'as an array';
  for (const file of group) {
    if (!isRecord(file) || typeof file.path !== 'string' || typeof file.digest !== 'string' || (file.kind !== 'file' && file.kind !== 'directory')) {
      return 'with path, digest and kind';
    }
  }
  return undefined;
}

/** Validate exactly the manifest shapes verification reads, so an invalid shape fails as a check instead of throwing. */
function manifestShapeError(parsed: unknown): string | undefined {
  if (!isRecord(parsed)) return 'must contain a JSON object';
  if (!isRecord(parsed.hosts)) return 'must contain a "hosts" object';
  if (parsed.mode !== undefined && parsed.mode !== 'roles' && parsed.mode !== 'worker') {
    return 'must record "mode" as "roles" or "worker"';
  }
  if (parsed.skills !== undefined) {
    const error = managedFilesShapeError(parsed.skills);
    if (error !== undefined) return `must record "skills" ${error}`;
  }
  for (const [host, group] of Object.entries(parsed.hosts)) {
    const error = managedFilesShapeError(group);
    if (error !== undefined) return `must record hosts.${host} ${error}`;
  }
  if (parsed.contracts !== undefined) {
    if (!isRecord(parsed.contracts)) return 'must record "contracts" as an object';
    for (const [host, contract] of Object.entries(parsed.contracts)) {
      if (!isRecord(contract) || typeof contract.path !== 'string' || typeof contract.digest !== 'string') return `must record contract ${host} with path and digest`;
    }
  }
  if (parsed.skills_manifests !== undefined) {
    if (!isRecord(parsed.skills_manifests)) return 'must record "skills_manifests" as an object';
    for (const [host, record] of Object.entries(parsed.skills_manifests)) {
      if (!isRecord(record) || typeof record.path !== 'string' || !isRecord(record.entry) || typeof record.created !== 'boolean') {
        return `must record skills_manifests.${host} with path, an entry object and created`;
      }
      const entry = record.entry;
      if (typeof entry.path !== 'string' || entry.path.length === 0) return `must record skills_manifests.${host} (${record.path}) entry with a non-empty path`;
      if (!Array.isArray(entry.include_only) || !entry.include_only.every((item) => typeof item === 'string')) {
        return `must record skills_manifests.${host} (${record.path}) entry with an include_only array of strings`;
      }
    }
  }
  if (parsed.sync_hooks !== undefined) {
    if (!isRecord(parsed.sync_hooks)) return 'must record "sync_hooks" as an object';
    for (const [host, record] of Object.entries(parsed.sync_hooks)) {
      if (!isRecord(record) || typeof record.path !== 'string' || record.path.length === 0) return `must record sync_hooks.${host} with a path`;
      if (record.kind === 'plugin') {
        if (typeof record.digest !== 'string' || record.digest.length === 0) return `must record sync_hooks.${host} (${record.path}) with a plugin digest`;
      } else if (record.kind === 'configuration') {
        if (!Array.isArray(record.entries)) return `must record sync_hooks.${host} (${record.path}) with an entries array`;
        for (const entry of record.entries) {
          if (!isRecord(entry) || typeof entry.event !== 'string' || entry.event.length === 0 || typeof entry.index !== 'number' || !isRecord(entry.group) || !Array.isArray(entry.group.hooks)) {
            return `must record sync_hooks.${host} (${record.path}) entries with event, index and group`;
          }
          for (const hook of entry.group.hooks) {
            if (!isRecord(hook) || hook.type !== 'command' || typeof hook.command !== 'string') {
              return `must record sync_hooks.${host} (${record.path}) hooks with type "command" and command`;
            }
          }
        }
      } else if (record.kind === 'named_hook') {
        if (typeof record.key !== 'string' || record.key.length === 0) return `must record sync_hooks.${host} (${record.path}) with a hook key`;
        if (!isRecord(record.spec)) return `must record sync_hooks.${host} (${record.path}) with a named hook spec object`;
        if (typeof record.created !== 'boolean') return `must record sync_hooks.${host} (${record.path}) with created`;
      } else {
        return `must record sync_hooks.${host} (${record.path}) with a supported kind`;
      }
    }
  }
  return undefined;
}

async function readManifest(home: string): Promise<{ manifest: InstallManifest } | { error: string }> {
  const path = join(home, manifestRelative);
  try {
    const parsed: unknown = JSON.parse(await readFile(path, 'utf8'));
    const shapeError = manifestShapeError(parsed);
    if (shapeError !== undefined) return { error: `${manifestRelative} (${path}) ${shapeError}` };
    return { manifest: parsed as InstallManifest };
  } catch (error) {
    return { error: `${manifestRelative} (${path}) is not readable: ${error instanceof Error ? error.message : String(error)}` };
  }
}

async function verifyFile(home: string, file: ManifestFile, checks: InstallationCheck[], recovery: string): Promise<void> {
  const path = resolve(home, file.path);
  const id = `install.file.${file.path}`;
  if (!insideHome(home, path)) {
    checks.push(check(id, 'fail', `Managed path escapes the installation root: ${file.path} (${path}).`, recovery));
    return;
  }
  let info: Awaited<ReturnType<typeof stat>>;
  try {
    info = await stat(path);
  } catch {
    checks.push(check(id, 'fail', `Managed ${file.kind} is missing: ${file.path} (${path}); expected ${file.digest}.`, recovery));
    return;
  }
  if (file.kind === 'directory') {
    checks.push(info.isDirectory()
      ? check(id, 'pass', `Managed directory exists: ${file.path} (${path}).`)
      : check(id, 'fail', `Managed directory is not a directory: ${file.path} (${path}).`, recovery));
    return;
  }
  if (!info.isFile()) {
    checks.push(check(id, 'fail', `Managed file is not a regular file: ${file.path} (${path}).`, recovery));
    return;
  }
  const actual = sha256(await readFile(path));
  checks.push(actual === file.digest
    ? check(id, 'pass', `Managed file digest matches: ${file.path} (${file.digest}).`)
    : check(id, 'fail', `Managed file differs from its recorded digest: ${file.path} (${path}); expected ${file.digest}, actual ${actual}.`, recovery));
}

async function verifyContract(home: string, host: Host, record: ContractRecord, checks: InstallationCheck[], recovery: string): Promise<void> {
  const path = resolve(home, record.path);
  const id = `install.contract.${host}`;
  let contents: string;
  try {
    contents = await readFile(path, 'utf8');
  } catch {
    checks.push(check(id, 'fail', `Managed contract entry is missing: ${record.path} (${path}); expected ${record.digest}.`, recovery));
    return;
  }
  const block = locateContractBlock(contents);
  if (block === undefined) {
    checks.push(check(id, 'fail', `Managed contract entry has no unique ai-workflow block: ${record.path} (${path}).`, recovery));
    return;
  }
  const actual = sha256(block.blockText);
  checks.push(actual === record.digest
    ? check(id, 'pass', `Managed contract block digest matches: ${record.path} (${record.digest}).`)
    : check(id, 'fail', `Managed contract block differs from its recorded digest: ${record.path} (${path}); expected ${record.digest}, actual ${actual}.`, recovery));
}

function matchingGroupPositions(groups: unknown[], group: HookGroup): number[] {
  return groups.flatMap((candidate, index) => isDeepStrictEqual(candidate, group) ? [index] : []);
}

async function codexHooksDisabled(home: string): Promise<{ disabled: boolean; path: string }> {
  const path = join(home, '.codex/config.toml');
  try {
    let features = false;
    for (const line of (await readFile(path, 'utf8')).split(/\r?\n/)) {
      const heading = /^\s*\[([^\]]+)\]\s*(?:#.*)?$/.exec(line);
      if (heading) features = heading[1]?.trim() === 'features';
      else if (features && /^\s*hooks\s*=\s*false\s*(?:#.*)?$/.test(line)) return { disabled: true, path };
    }
  } catch {
    return { disabled: false, path };
  }
  return { disabled: false, path };
}

async function verifySynchronization(
  home: string,
  host: Host,
  record: SynchronizationOwnership | undefined,
  checks: InstallationCheck[],
  recovery: string,
): Promise<void> {
  const id = `install.sync.${host}`;
  if (record === undefined) {
    checks.push(check(id, 'fail', `Synchronization ownership is missing for ${host} under ${home}.`, recovery));
    return;
  }
  const path = resolve(home, record.path);
  if (record.kind === 'plugin') {
    let contents: Buffer;
    try {
      contents = await readFile(path);
    } catch {
      checks.push(check(id, 'fail', `Owned plugin is missing: ${record.path} (${path}); expected ${record.digest}.`, recovery));
      return;
    }
    const actual = sha256(contents);
    checks.push(actual === record.digest
      ? check(id, 'pass', `Owned plugin digest matches: ${record.path} (${record.digest}).`)
      : check(id, 'fail', `Owned plugin differs from its recorded digest: ${record.path} (${path}); expected ${record.digest}, actual ${actual}.`, recovery));
    return;
  }
  let config: Record<string, unknown> & { hooks?: Record<string, unknown[]> };
  try {
    const parsed: unknown = JSON.parse(await readFile(path, 'utf8'));
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('must be a JSON object');
    config = parsed as Record<string, unknown> & { hooks?: Record<string, unknown[]> };
  } catch (error) {
    checks.push(check(id, 'fail', `Owned hook configuration is unreadable: ${record.path} (${path}): ${error instanceof Error ? error.message : String(error)}`, recovery));
    return;
  }
  if (record.kind === 'named_hook') {
    const disk = config[record.key];
    if (isRecord(disk) && disk.enabled === false) {
      checks.push(check(id, 'warn', `Named hook "${record.key}" is disabled by user configuration in ${record.path} (${path}); the disabling configuration was not changed.`, recovery));
    } else {
      checks.push(isDeepStrictEqual(disk, record.spec)
        ? check(id, 'pass', `Named hook "${record.key}" registration matches its recorded spec: ${record.path} (${path}).`)
        : check(id, 'fail', `Named hook "${record.key}" registration is missing or changed in ${record.path} (${path}).`, recovery));
    }
    return;
  }
  const disabled = host === 'claude'
    ? config.disableAllHooks === true
    : host === 'codex' && (await codexHooksDisabled(home)).disabled;
  if (disabled) {
    const disabledPath = host === 'codex' ? join(home, '.codex/config.toml') : path;
    checks.push(check(`install.hooks-disabled.${host}`, 'warn', `Native hooks are disabled by user configuration in ${relative(home, disabledPath)} (${disabledPath}); the disabling configuration was not changed.`, recovery));
  }
  for (const entry of record.entries) {
    const groups = config.hooks?.[entry.event];
    const matches = Array.isArray(groups) ? matchingGroupPositions(groups, entry.group) : [];
    const entryId = `install.hook.${host}.${entry.event}.${entry.index}`;
    if (matches.length === 1) {
      checks.push(check(entryId, 'pass', `Hook registration ${entry.event} is present.`));
    } else if (matches.length > 1) {
      checks.push(check(entryId, 'warn', `Hook registration ${entry.event} is ambiguous in ${record.path} (${path}); multiple groups match the recorded group.`, recovery));
    } else {
      checks.push(check(entryId, 'fail', `Hook registration ${entry.event} is missing or changed in ${record.path} (${path}).`, recovery));
    }
  }
}

async function verifySkillsManifest(
  home: string,
  host: Host,
  record: SkillsManifestRecord,
  checks: InstallationCheck[],
  recovery: string,
): Promise<void> {
  const id = `install.skills-manifest.${host}`;
  const path = resolve(home, record.path);
  const entriesPath = typeof record.entry.path === 'string' ? record.entry.path : '';
  const includeOnly = Array.isArray(record.entry.include_only) ? record.entry.include_only.join(', ') : '';
  let entries: unknown[];
  try {
    const parsed: unknown = JSON.parse(await readFile(path, 'utf8'));
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('must be a JSON object');
    const candidate = (parsed as { entries?: unknown }).entries;
    if (!Array.isArray(candidate)) throw new Error('must record an "entries" array');
    entries = candidate;
  } catch (error) {
    checks.push(check(id, 'fail', `Owned skills manifest is unreadable: ${record.path} (${path}): ${error instanceof Error ? error.message : String(error)}`, recovery));
    return;
  }
  if (!entries.some((candidate) => isDeepStrictEqual(candidate, record.entry))) {
    checks.push(check(id, 'fail', `Owned skills entry for ${entriesPath} with include_only [${includeOnly}] is missing or changed in ${record.path} (${path}).`, recovery));
    return;
  }
  let directory = false;
  try {
    directory = (await stat(resolve(home, entriesPath))).isDirectory();
  } catch {
    directory = false;
  }
  checks.push(directory
    ? check(id, 'pass', `Owned skills entry is present with include_only [${includeOnly}]: ${record.path} (${path}) points at ${entriesPath}.`)
    : check(id, 'fail', `Owned skills entry path is missing: ${entriesPath}; recorded in ${record.path} (${path}).`, recovery));
}

async function verifySkillsLink(home: string, host: Host, checks: InstallationCheck[]): Promise<void> {
  const linkRelative = hostSkillsLinks[host];
  if (linkRelative === undefined) return;
  const path = join(home, linkRelative);
  let info: Awaited<ReturnType<typeof lstat>>;
  try {
    info = await lstat(path);
  } catch {
    return;
  }
  if (!info.isSymbolicLink()) return;
  const expectedPath = join(home, sharedSkillsRelative);
  const relativeTarget = relative(dirname(path), expectedPath).replaceAll('\\', '/');
  const recovery = `ln -sfn "${relativeTarget}" "${path}"`;
  let expected: string;
  try {
    expected = await realpath(expectedPath);
  } catch {
    expected = expectedPath;
  }
  let resolved: string;
  try {
    resolved = await realpath(path);
  } catch {
    checks.push(check(`install.skills-link.${host}`, 'fail', `Host-scoped skills link ${linkRelative} (${path}) is broken; expected it to resolve to ${sharedSkillsRelative} (${expectedPath}).`, recovery));
    return;
  }
  checks.push(resolved === expected
    ? check(`install.skills-link.${host}`, 'pass', `Host-scoped skills link ${linkRelative} resolves to ${sharedSkillsRelative} (${expected}).`)
    : check(`install.skills-link.${host}`, 'fail', `Host-scoped skills link ${linkRelative} (${path}) resolves to ${resolved}; expected ${sharedSkillsRelative} (${expected}).`, recovery));
}

async function verifyAntigravityShadowAgents(home: string, files: ManifestFile[], checks: InstallationCheck[]): Promise<void> {
  const prefix = '.gemini/config/agents/';
  for (const file of files) {
    if (!file.path.startsWith(prefix) || !file.path.endsWith('.md')) continue;
    const role = file.path.slice(prefix.length, -'.md'.length);
    if (role.length === 0 || role.includes('/')) continue;
    const shadowDir = join(home, prefix, role);
    let entries: string[];
    try {
      entries = await readdir(shadowDir);
    } catch {
      continue;
    }
    const match = entries.find((entry) => entry.toLowerCase() === 'agent.md');
    if (match === undefined) continue;
    const shadowRelative = `${prefix}${role}/${match}`;
    const shadowPath = join(shadowDir, match);
    checks.push(check(
      `install.shadow-agent.antigravity.${role}`,
      'warn',
      `Duplicate directory-form Antigravity agent ${shadowRelative} (${shadowPath}) shadows managed ${file.path}; Antigravity discovers both forms and may load a stale copy.`,
      `Remove the duplicate directory "${shadowDir}" after confirming it holds no custom instructions.`,
    ));
  }
}

/**
 * Verify installation integrity without repairing anything: recorded file digests, contract
 * blocks, plugin and hook ownership, disabled hook configuration, duplicate Antigravity
 * directory agents and host-scoped shared-skill link identity. The check ids are stable and
 * each fault names the exact path, identity or SHA.
 */
export async function verifyInstallation(home: string, targetHosts?: Host[]): Promise<InstallationReport> {
  const root = resolve(home);
  const checks: InstallationCheck[] = [];
  const recovery = installRecovery(root);
  const read = await readManifest(root);
  if ('error' in read) {
    checks.push(check('install.manifest', 'fail', `Installation manifest is invalid: ${read.error}.`, recovery));
    return { home: root, valid: false, checks };
  }
  const manifest = read.manifest;
  const mode = manifest.mode ?? 'roles';
  checks.push(check('install.manifest', 'pass', `Installation manifest is readable: ${relative(root, join(root, manifestRelative))} (${join(root, manifestRelative)}).`));
  checks.push(check('install.mode', 'pass', `Installation mode is "${mode}".`));

  for (const file of manifest.skills ?? []) await verifyFile(root, file, checks, recovery);
  if (mode === 'worker') {
    const workerSkillRecorded = (manifest.skills ?? []).some((file) => file.path === `${sharedSkillsRelative}/worker/SKILL.md`);
    if (!workerSkillRecorded) {
      checks.push(check('install.worker-skill', 'fail', `Worker install mode requires ${sharedSkillsRelative}/worker/SKILL.md in manifest skills.`, `${recovery} --mode worker`));
    }
  }

  const recorded = hosts.filter((host) =>
    manifest.hosts[host] !== undefined
    || manifest.sync_hooks?.[host] !== undefined
    || manifest.contracts?.[host] !== undefined
    || manifest.skills_manifests?.[host] !== undefined);
  const selected = targetHosts ?? recorded;
  for (const host of selected) {
    const hasHostEntry = manifest.hosts[host] !== undefined;
    const files = manifest.hosts[host] ?? [];
    const contract = manifest.contracts?.[host];
    const skillsManifest = manifest.skills_manifests?.[host];
    const synchronization = manifest.sync_hooks?.[host];
    if (!hasHostEntry && contract === undefined && skillsManifest === undefined && synchronization === undefined) {
      checks.push(check(`install.host.${host}`, 'fail', `Host ${host} is not installed under ${root}.`, `ai-workflow install --host ${host} --home "${root}"`));
      continue;
    }
    if (mode === 'worker' && files.length > 0) {
      checks.push(check(`install.mode.${host}`, 'fail', `Host ${host} records ${files.length} managed role files while manifest mode is "worker".`, `ai-workflow install --host ${host} --home "${root}" --mode worker`));
    }
    for (const file of files) await verifyFile(root, file, checks, recovery);
    if (contract === undefined) checks.push(check(`install.contract.${host}`, 'fail', `Managed contract ownership is missing for ${host} under ${root}.`, recovery));
    else await verifyContract(root, host, contract, checks, recovery);
    if (skillsManifest !== undefined) await verifySkillsManifest(root, host, skillsManifest, checks, recovery);
    await verifySynchronization(root, host, synchronization, checks, recovery);
    await verifySkillsLink(root, host, checks);
    if (host === 'antigravity' && mode === 'roles') await verifyAntigravityShadowAgents(root, files, checks);
  }

  return { home: root, valid: !checks.some((entry) => entry.status === 'fail'), checks };
}
