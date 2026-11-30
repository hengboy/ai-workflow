import { readFile } from 'node:fs/promises';
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';
import { atomicWrite } from '../utils/fs.js';

/** The lean implementation record an ordinary plan keeps as its authoritative run state. */
export interface OrdinaryImplementationRecord {
  plan_id: string;
  status: 'in-progress' | 'completed';
  started_at?: string;
  completed_at?: string;
  commit?: string;
}

/** The caller-owned fields a lossless update may overwrite; every other field is preserved. */
export interface OrdinaryRecordUpdate {
  status: OrdinaryImplementationRecord['status'];
  started_at?: string;
  completed_at?: string;
  commit?: string;
}

/**
 * The fixed top-level field order shared by the lean and workspace record shapes. Unknown keys are
 * appended alphabetically, so an enriched record still renders deterministically.
 */
const RECORD_FIELD_ORDER: readonly string[] = [
  'plan_id',
  'status',
  'started_at',
  'completed_at',
  'commit',
  'root_tasks_commit',
  'reviewed_commit',
  'execution',
  'task_checkpoints',
];

interface OrdinaryRecordDocument {
  /** The parsed YAML object, including top-level fields this module does not interpret. */
  fields: Record<string, unknown>;
  record: OrdinaryImplementationRecord;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function asOptionalString(value: unknown, field: string, path: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`Malformed implementation record at ${path}: field "${field}" must be a non-empty string`);
  }
  return value;
}

/** Render one record object with the fixed field order and alphabetically appended unknown keys. */
function renderRecordFields(fields: Record<string, unknown>): string {
  const output: Record<string, unknown> = {};
  for (const field of RECORD_FIELD_ORDER) {
    if (fields[field] !== undefined) output[field] = fields[field];
  }
  for (const key of Object.keys(fields).filter((key) => !RECORD_FIELD_ORDER.includes(key)).sort()) {
    if (fields[key] !== undefined) output[key] = fields[key];
  }
  return stringifyYaml(output);
}

/**
 * Render the lean ordinary record with a fixed field order so repeated identical updates stay
 * byte-identical. Absent optional fields are omitted rather than invented.
 */
export async function writeOrdinaryRecord(path: string, record: OrdinaryImplementationRecord): Promise<void> {
  const fields: Record<string, unknown> = { plan_id: record.plan_id, status: record.status };
  if (record.started_at !== undefined) fields.started_at = record.started_at;
  if (record.completed_at !== undefined) fields.completed_at = record.completed_at;
  if (record.commit !== undefined) fields.commit = record.commit;
  await atomicWrite(path, renderRecordFields(fields));
}

/**
 * Read one record document and validate only the fields every record shape shares. An absent file
 * returns `undefined`; a wrong plan identity or an unknown status is rejected as a contradiction.
 */
async function readRecordDocument(path: string, planId: string): Promise<OrdinaryRecordDocument | undefined> {
  let source: string;
  try {
    source = await readFile(path, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }

  let parsed: unknown;
  try {
    parsed = parseYaml(source);
  } catch {
    throw new Error(`Malformed implementation record YAML at ${path}`);
  }
  if (!isPlainObject(parsed)) throw new Error(`Malformed implementation record at ${path}: expected a YAML object`);
  if (parsed.plan_id !== planId) {
    throw new Error(
      `Implementation record at ${path} declares plan_id "${String(parsed.plan_id)}", expected "${planId}"`,
    );
  }
  const status = parsed.status;
  if (status !== 'in-progress' && status !== 'completed') {
    throw new Error(
      `Malformed implementation record at ${path}: field "status" must be "in-progress" or "completed"`,
    );
  }

  const record: OrdinaryImplementationRecord = { plan_id: planId, status };
  if (parsed.started_at !== undefined) record.started_at = asOptionalString(parsed.started_at, 'started_at', path);
  if (parsed.completed_at !== undefined) record.completed_at = asOptionalString(parsed.completed_at, 'completed_at', path);
  if (parsed.commit !== undefined) record.commit = asOptionalString(parsed.commit, 'commit', path);
  return { fields: parsed, record };
}

/**
 * Read the ordinary record leniently: optional fields may be missing, and an absent file returns
 * `undefined`.
 */
export async function readOrdinaryRecord(
  path: string,
  planId: string,
): Promise<OrdinaryImplementationRecord | undefined> {
  return (await readRecordDocument(path, planId))?.record;
}

/**
 * Update only the caller-owned fields of an existing record and preserve every other top-level field.
 * This never narrows an enriched workspace-shaped record to the lean ordinary shape, and the fixed
 * render order keeps repeated identical updates byte-identical.
 */
export async function updateOrdinaryRecord(path: string, planId: string, update: OrdinaryRecordUpdate): Promise<void> {
  const document = await readRecordDocument(path, planId);
  if (document === undefined) throw new Error(`No implementation record to update at ${path}`);
  const fields: Record<string, unknown> = { ...document.fields };
  fields.status = update.status;
  if (update.started_at !== undefined) fields.started_at = update.started_at;
  if (update.completed_at !== undefined) fields.completed_at = update.completed_at;
  if (update.commit !== undefined) fields.commit = update.commit;
  await atomicWrite(path, renderRecordFields(fields));
}
