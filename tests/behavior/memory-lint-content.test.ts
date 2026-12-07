import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import { packagePath } from '../../src/utils/schema.js';

// Static delivered-content evidence for the agent-text lint. These assertions read the shipped
// README and MEMORY as public artifacts; they prove the documented command surface and the
// standard that the lint enforces exist, not the semantic sufficiency of the prose.

const MEMORY = 'MEMORY.md';
const README = 'README.md';

function flat(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

describe('memory lint command surface is documented', () => {
  it('records the read-only, no-gate character of the command', async () => {
    const memory = flat(await readFile(packagePath(MEMORY), 'utf8'));

    expect(memory, 'MEMORY records the advisory memory lint command').toMatch(/ai-workflow memory lint/);
    expect(memory, 'MEMORY states that it writes no file').toMatch(/writes no file/i);
    expect(memory, 'MEMORY states that it applies no size quota').toMatch(/applies no size quota/i);
    expect(memory, 'MEMORY keeps a finding out of the workflow-gate vocabulary').toMatch(
      /never authorizes or blocks a workflow phase/i,
    );
  });

  it('names the stable warning codes and what each one means', async () => {
    const memory = flat(await readFile(packagePath(MEMORY), 'utf8'));

    expect(memory, 'the self-restatement code is named').toContain('memory-restates-skill');
    expect(memory, 'the stale-note-path code is named').toContain('note-stale-path');
    expect(memory, 'the restatement rule names the copied-run measure').toMatch(
      /memory-restates-skill[^.]{0,200}verbatim run/i,
    );
    expect(memory, 'the stale-path rule requires the removal to be recorded').toMatch(
      /note-stale-path[^.]{0,200}removal/i,
    );
  });

  it('documents the command in the README operator-tooling section', async () => {
    const readme = flat(await readFile(packagePath(README), 'utf8'));

    expect(readme, 'README names the memory lint command').toMatch(/ai-workflow memory lint/);
    expect(readme, 'README gives the project argument form').toMatch(
      /ai-workflow memory lint[^.]{0,80}--project/i,
    );
  });
});

describe('the MEMORY content standard replaces prose with a command', () => {
  it('states the standard and delegates the decidable part to the lint', async () => {
    const memory = flat(await readFile(packagePath(MEMORY), 'utf8'));

    expect(memory, 'MEMORY states the no-restatement standard').toMatch(
      /never restates what another artifact already carries/i,
    );
    expect(memory, 'MEMORY names the three artifacts a standard must not restate').toMatch(
      /skill[^.]{0,300}signature[^.]{0,200}navigation/i,
    );
    expect(memory, 'MEMORY keeps a note path only for its lasting rationale').toMatch(
      /keeps a note path only when the note holds the lasting rationale/i,
    );
  });

  it('keeps an active note citation a current claim rather than history', async () => {
    const memory = flat(await readFile(packagePath(MEMORY), 'utf8'));

    expect(memory, 'MEMORY requires note citations to stay current in the same change').toMatch(
      /active note that cites a path or symbol must keep that citation current in the same change/i,
    );
    expect(memory, 'MEMORY forbids leaving a stale current claim').toMatch(
      /never left as a stale current claim/i,
    );
  });
});
