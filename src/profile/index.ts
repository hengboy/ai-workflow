import YAML from 'yaml';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { Profile } from '../generated/profile.schema.js';
import { formatSchemaErrors, schemaValidator } from '../utils/schema.js';

export type { Profile };
export type InstallMode = 'roles' | 'worker';

const profileName = /^[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?$/i;
// Legacy roles retired before or in v1.0; kept only to emit actionable errors before schema validation.
const retiredRoles = new Set([
  'task-worker',
  'backend',
  'documentation-maintainer',
  'file-explorer',
  'frontend',
  'git-operator',
  'researcher',
  'spec-review',
  'standards-review',
  'test'
]);

function referencedRetiredRoles(profile: unknown): string[] {
  if (profile === null || typeof profile !== 'object') return [];
  const agents = (profile as { agents?: unknown }).agents;
  if (agents === null || typeof agents !== 'object') return [];
  return Object.keys(agents).filter((role) => retiredRoles.has(role)).sort();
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
  const retired = referencedRetiredRoles(profile);
  if (retired.length > 0) {
    const label = retired.length === 1 ? `the removed role ${retired[0]}` : `removed roles ${retired.join(', ')}`;
    throw new Error(`Profile ${name} references ${label}; migrate to scout, implementer, or reviewer before installing.`);
  }
  const validate = await schemaValidator('profile.schema.json');
  if (!validate(profile)) throw new Error(`Invalid profile ${name}: ${formatSchemaErrors(validate.errors)}`);
  return profile as Profile;
}
