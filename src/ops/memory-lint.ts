import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { exists } from '../utils/fs.js';

/**
 * Advisory agent-text lint. It reports mechanically decidable duplication and staleness in the
 * project's agent-facing standards documents, so the same classes are caught by a command
 * instead of by prose instructions that ask an author to notice them. The lint decides no
 * phase, review, verdict or acceptance outcome, applies no size quota and writes no file.
 */

/**
 * The shortest verbatim run that still proves a bullet copies a skill rather than naming a shared
 * obligation: a restated procedure runs to whole sentences, while a rule the contract and the skill
 * both state honestly is far shorter. Measured against the shipped skills, the longest genuine
 * shared-obligation overlap is 33 words, so the threshold sits above it.
 */
const restatedRunWords = 40;

/** One advisory finding. `code` is stable; `path` is absolute. */
export interface MemoryLintWarning {
  code: string;
  path: string;
  message: string;
}

export interface MemoryLintResult {
  valid: boolean;
  memory: string | null;
  warnings: MemoryLintWarning[];
}

const skillRoot = 'templates/skills';
const notesRoot = '.ai-workflow/notes';

/** Active note lifecycles; the sealed archive is excluded by design. */
const activeLifecycles = ['proposed', 'implemented', 'rejected'] as const;

/** Sentences that already record a removal, so the cited path is history rather than a stale fact. */
const removal = /\b(?:removed|deleted|superseded|retired|replaced|no longer)\b|被移除|已移除|被删除|被取代|不再/i;

/** Whitespace-normalized lowercase words, so a verbatim run survives source wrapping. */
function words(text: string): string[] {
  return text.replace(/\s+/g, ' ').trim().toLowerCase().split(' ').filter((word) => word !== '');
}

/** Level-one-section and list-item blocks, so one bullet cannot hide a finding in another. */
function bullets(text: string): { index: number; body: string }[] {
  const blocks: { index: number; body: string }[] = [];
  let current: string[] = [];
  let start = 0;
  const flush = (): void => {
    if (current.length > 0) blocks.push({ index: start, body: current.join(' ') });
    current = [];
  };
  for (const [index, line] of text.split('\n').entries()) {
    if (line.trim() === '') {
      flush();
      continue;
    }
    if (/^(?:#{1,6}\s|[-*]\s|\d+\.\s)/.test(line)) {
      flush();
      start = index;
    }
    current.push(line);
  }
  flush();
  return blocks;
}

/** Every Markdown file under a shipped skills tree, sorted for a deterministic report. */
async function skillFiles(root: string): Promise<string[]> {
  const directory = join(root, skillRoot);
  const names = await readdir(directory).catch(() => [] as string[]);
  const files: string[] = [];
  for (const name of names.sort()) {
    const path = join(directory, name, 'SKILL.md');
    if (await exists(path)) files.push(path);
  }
  return files;
}

/** The longest verbatim run, in words, that `words(candidate)` shares with `source`. */
function longestSharedRun(candidate: readonly string[], source: readonly string[]): number {
  const width = restatedRunWords;
  if (candidate.length < width) return 0;
  const windows = new Set<string>();
  for (let index = 0; index + width <= source.length; index += 1) windows.add(source.slice(index, index + width).join(' '));
  for (let index = 0; index + width <= candidate.length; index += 1) {
    if (windows.has(candidate.slice(index, index + width).join(' '))) return width;
  }
  return 0;
}

/** Repository-relative paths a text cites in backticks or bare form. */
function citedPaths(text: string): string[] {
  const pattern = /(?:^|[\s`(])((?:src|templates|tests|scripts|schemas)\/[A-Za-z0-9._/-]+\.(?:ts|md|json|yaml|yml|js))/g;
  return [...text.matchAll(pattern)].map((match) => match[1] ?? '').filter((path) => path !== '');
}

/** Markdown files directly under `<notes>/<lifecycle>/<class>/`, sorted, archive excluded. */
async function activeNoteFiles(root: string): Promise<string[]> {
  const files: string[] = [];
  for (const lifecycle of activeLifecycles) {
    const lifecycleDirectory = join(root, notesRoot, lifecycle);
    const classes = await readdir(lifecycleDirectory, { withFileTypes: true }).catch(() => []);
    for (const entry of classes.filter((candidate) => candidate.isDirectory()).sort((left, right) => left.name.localeCompare(right.name))) {
      const classDirectory = join(lifecycleDirectory, entry.name);
      const bodies = await readdir(classDirectory).catch(() => [] as string[]);
      for (const body of bodies.sort()) if (body.endsWith('.md')) files.push(join(classDirectory, body));
    }
  }
  return files;
}

/**
 * Lint MEMORY and the active notes. `valid` reports whether any finding exists, so the CLI can
 * fail a repository check the way a lint error does. No finding ever authorizes or blocks a
 * workflow phase, review or acceptance decision, and the function writes no file.
 */
export async function lintMemory(root: string): Promise<MemoryLintResult> {
  const warnings: MemoryLintWarning[] = [];
  const memoryPath = join(root, 'MEMORY.md');
  const memoryText = await readFile(memoryPath, 'utf8').catch(() => null);
  if (memoryText === null) {
    return { valid: false, memory: null, warnings: [{ code: 'memory-missing', path: memoryPath, message: 'MEMORY.md is absent; there is no current standards document to audit' }] };
  }

  const memoryBullets = bullets(memoryText);
  const skills = await skillFiles(root);
  for (const skill of skills) {
    const source = words(await readFile(skill, 'utf8'));
    for (const bullet of memoryBullets) {
      if (longestSharedRun(words(bullet.body), source) >= restatedRunWords) {
        warnings.push({
          code: 'memory-restates-skill',
          path: memoryPath,
          message: `a bullet repeats at least ${restatedRunWords} verbatim words of ${skill.slice(root.length + 1)}; the skill is loaded when used, so MEMORY needs only its project-specific standard`,
        });
        break;
      }
    }
  }

  for (const note of await activeNoteFiles(root)) {
    const body = await readFile(note, 'utf8').catch(() => '');
    for (const [index, line] of body.split('\n').entries()) {
      if (removal.test(line)) continue;
      for (const path of citedPaths(line)) {
        if (await exists(join(root, path))) continue;
        warnings.push({
          code: 'note-stale-path',
          path: `${note}:${index + 1}`,
          message: `cites ${path}, which does not exist, without recording its removal in the same sentence`,
        });
      }
    }
  }

  warnings.sort((left, right) => left.path.localeCompare(right.path) || left.code.localeCompare(right.code) || left.message.localeCompare(right.message));
  return { valid: warnings.length === 0, memory: memoryPath, warnings };
}
