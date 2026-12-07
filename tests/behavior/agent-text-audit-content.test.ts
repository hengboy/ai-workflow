import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import { packagePath } from '../../src/utils/schema.js';

const skillFile = packagePath('templates', 'skills', 'agent-text-audit', 'SKILL.md');

async function deliveredSkill(): Promise<string> {
  return (await readFile(skillFile, 'utf8')).replace(/\s+/g, ' ');
}

describe('agent-text-audit delivered skill boundaries', () => {
  it('AC-001 inventories every agent-facing document and classifies each claim', async () => {
    const text = await deliveredSkill();
    expect(text).toMatch(/AGENTS\.md/);
    expect(text).toMatch(/skills?/i);
    expect(text).toMatch(/cursor rules/i);
    expect(text).toMatch(/architecture\/spec markdown/i);
    expect(text).toMatch(/byte size/i);
    expect(text).toMatch(/restates? code or types/i);
    expect(text).toMatch(/mechanically enforceable/i);
    expect(text).toMatch(/irreducible judgment call/i);
  });

  it('AC-002 moves enforceable rules into CI, lints and tests before pruning prose', async () => {
    const text = await deliveredSkill();
    expect(text).toMatch(/CI\/lints\/tests/i);
    expect(text).toMatch(/delete the dead prose/i);
    expect(text).toMatch(/root instructions/i);
    expect(text).toMatch(/automated checks cannot catch/i);
  });

  it('AC-003 pre-registers the prune rule and runs three isolated A/B/C replicates', async () => {
    const text = await deliveredSkill();
    expect(text).toMatch(/1 to 2 representative real tasks/i);
    expect(text).toMatch(/objective rubric/i);
    expect(text).toMatch(/stress tests/i);
    expect(text).toMatch(/pre-register a prune rule/i);
    expect(text).toMatch(/median[^.]{0,80}at least 2 points|at least 2 points/i);
    expect(text).toMatch(/3 fresh isolated replicates per condition/i);
    expect(text).toMatch(/differ ONLY in the text under test/i);
    expect(text).toMatch(/A: full current instructions\/skills/i);
    expect(text).toMatch(/B: domain-only instructions/i);
    expect(text).toMatch(/C: minimal root instructions only \(0 skills\/extra docs\)/i);
  });

  it('AC-004 audits transcript leaks and grades only blinded diffs and artifacts', async () => {
    const text = await deliveredSkill();
    expect(text).toMatch(/transcripts? for leaks/i);
    expect(text).toMatch(/files were actually opened/i);
    expect(text).toMatch(/system prompt/i);
    expect(text).toMatch(/blinded diffs \+ built artifacts only/i);
    expect(text).toMatch(/strip branch names, SHAs, and notes/i);
    expect(text).toMatch(/separate judge model/i);
    expect(text).toMatch(/automated probe tests/i);
  });

  it('AC-005 reports the scorecard, deletes failing sets and converts recurring failures into tests or lints', async () => {
    const text = await deliveredSkill();
    expect(text).toMatch(/scorecard/i);
    expect(text).toMatch(/never opened/i);
    expect(text).toMatch(/hurt or helped/i);
    expect(text).toMatch(/delete everything that fails the pre-registered prune rule/i);
    expect(text).toMatch(/recurring failure modes into tests or lints, not new prose/i);
  });
});
