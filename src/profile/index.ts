import YAML from 'yaml';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { Profile } from '../generated/profile.schema.js';
import { formatSchemaErrors, schemaValidator } from '../utils/schema.js';

export type { Profile };
export type InstallMode = 'roles' | 'worker';

/**
 * Evaluate profile compatibility with the chosen install mode.
 * In `worker` mode, per-role agent entries are ignored and reported as non-blocking warnings.
 */
export function profileModeWarnings(profile: Profile | undefined, mode: InstallMode): string[] {
  if (mode !== 'worker' || profile === undefined) return [];
  const roles = Object.keys(profile.agents).sort();
  if (roles.length === 0) return [];
  return [`Profile role entries (${roles.join(', ')}) are ignored in worker install mode.`];
}

const profileName = /^[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?$/i;
// Legacy role removed by plan 20260910-remove-task-worker; kept only to reject old profiles before mutation.
const removedRole = 'task-worker';

function referencesRemovedRole(profile: unknown): boolean {
  if (profile === null || typeof profile !== 'object') return false;
  const agents = (profile as { agents?: unknown }).agents;
  return agents !== null && typeof agents === 'object' && removedRole in agents;
}

export function profilePath(home: string, name: string): string {
  if (!profileName.test(name)) throw new Error(`Invalid profile name: ${name}`);
  return join(resolve(home), '.config/ai-workflow/profiles', `${name}.yaml`);
}

export async function loadProfile(home: string, name: string): Promise<Profile> {
  const path = profilePath(home, name);
  let source: string;
  try { source = await readFile(path, 'utf8'); } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') throw new Error(`Profile does not exist: ${name}`);
    throw error;
  }
  let profile: unknown;
  try { profile = YAML.parse(source) as unknown; } catch (error) { throw new Error(`Invalid profile ${name}: ${error instanceof Error ? error.message : String(error)}`); }
  if (referencesRemovedRole(profile)) throw new Error(`Profile ${name} references the removed role ${removedRole}; migrate the profile before installing.`);
  const validate = await schemaValidator('profile.schema.json');
  if (!validate(profile)) throw new Error(`Invalid profile ${name}: ${formatSchemaErrors(validate.errors)}`);
  return profile as Profile;
}
