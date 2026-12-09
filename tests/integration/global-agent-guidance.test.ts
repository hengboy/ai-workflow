import { describe, expect, it } from 'vitest';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { install } from '../../src/install/index.js';
import { exists } from '../../src/utils/fs.js';
import { packagePath } from '../../src/utils/schema.js';
import { temporary } from '../helpers.js';

const BEGIN = '<!-- ai-workflow:begin -->';
const END = '<!-- ai-workflow:end -->';
const globalFiles = {
  opencode: '.config/opencode/AGENTS.md',
  claude: '.claude/CLAUDE.md',
  codex: '.codex/AGENTS.md',
  antigravity: '.gemini/AGENTS.md',
} as const;

async function contract(): Promise<string> {
  return readFile(packagePath('templates', 'contract', 'AGENTS.md'), 'utf8');
}
async function projectContract(): Promise<string> {
  return readFile(packagePath('templates', 'project', 'AGENTS.md'), 'utf8');
}
function blockBody(file: string): string {
  const begin = file.indexOf(BEGIN);
  const end = file.indexOf(END);
  return file.slice(begin + BEGIN.length + 1, end);
}
async function read(home: string, relative: string): Promise<string> {
  return readFile(join(home, relative), 'utf8');
}

describe('global agent guidance (v1.0)', () => {
  it('AC-001 installs the byte-identical short project-contract entry into every host', async () => {
    const home = await temporary('ai-workflow-global-guidance-');
    const contents = await contract();

    await install(['opencode', 'claude', 'codex', 'antigravity'], { home });

    for (const host of Object.keys(globalFiles) as Array<keyof typeof globalFiles>) {
      const file = await read(home, globalFiles[host]);
      expect(file.split(BEGIN)).toHaveLength(2);
      expect(file.split(END)).toHaveLength(2);
      expect(blockBody(file)).toBe(contents);
    }

    expect(contents).toMatch(/explicitly\s+read\s+`?\.ai-workflow\/AGENTS\.md`?/i);
    expect(contents).toMatch(/missing[\s\S]{0,160}init\s+.*--upgrade/i);
    expect(contents).toMatch(/MEMORY\.md/);
    expect(contents).toContain('/worker');
  });

  it('AC-010 keeps exactly one contract file under templates/contract', async () => {
    expect(await readdir(packagePath('templates', 'contract'))).toEqual(['AGENTS.md']);
  });

  it('keeps the v1.0 minimal project contract with constitution, routing, playbooks, and four-field report', async () => {
    const contents = await projectContract();

    expect(contents).toContain('## Constitution');
    expect(contents).toContain('## Routing');
    expect(contents).toContain('Direct');
    expect(contents).toContain('Planned');
    expect(contents).toContain('Mechanical');
    expect(contents).toContain('implementation.yaml');
    expect(contents).toContain('/worker');
    expect(contents).toContain('Status');
    expect(contents).toContain('Summary');
    expect(contents).toContain('Evidence');
    expect(contents).toContain('Open items');
    expect(contents).not.toMatch(/\bADR\b/);
  });

  it('AC-005 installs the single-source contract block into .gemini/AGENTS.md and preserves user prose', async () => {
    const home = await temporary('ai-workflow-antigravity-guidance-');
    const original = 'user header\n\nproject-specific guidance\n';
    await mkdir(join(home, '.gemini'), { recursive: true });
    await writeFile(join(home, '.gemini/AGENTS.md'), original);

    await install(['antigravity'], { home });
    await install(['antigravity'], { home });

    const file = await read(home, '.gemini/AGENTS.md');
    expect(file.startsWith(original)).toBe(true);
    expect(file.split(BEGIN)).toHaveLength(2);
    expect(file.split(END)).toHaveLength(2);
    expect(blockBody(file)).toBe(await contract());
  });

  it('AC-005 never creates or modifies .gemini/GEMINI.md', async () => {
    const fresh = await temporary('ai-workflow-antigravity-gemini-fresh-');
    await install(['antigravity'], { home: fresh });
    expect(await exists(join(fresh, '.gemini/GEMINI.md'))).toBe(false);

    const existing = await temporary('ai-workflow-antigravity-gemini-existing-');
    await mkdir(join(existing, '.gemini'), { recursive: true });
    await writeFile(join(existing, '.gemini/GEMINI.md'), 'user-owned guidance\n');
    await install(['antigravity'], { home: existing });
    expect(await read(existing, '.gemini/GEMINI.md')).toBe('user-owned guidance\n');
  });
});
