import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import { packagePath } from '../../src/utils/schema.js';

const skillFile = packagePath('templates', 'skills', 'deep-research', 'SKILL.md');

async function deliveredSkill(): Promise<string> {
  return (await readFile(skillFile, 'utf8')).replace(/\s+/g, ' ');
}

describe('deep-research delivered skill boundaries', () => {
  it('AC-001 defines the trigger, multi-session dispatch, cited chat report, single-fact exclusion and attribution', async () => {
    const text = await deliveredSkill();
    expect(text).toMatch(/broad[- ]question|broad[^.]{0,30}question/i);
    expect(text).toMatch(/multi[- ]session|multiple[^.]{0,40}(?:researcher|session)|fresh[^.]{0,40}researcher/i);
    expect(text).toMatch(/cited[^.]{0,30}(?:chat|report)|(?:chat|report)[^.]{0,30}cited/i);
    expect(text).toMatch(/single[- ]fact|single fact/i);
    expect(text).toMatch(/Apache[- ]?2\.0/i);
    expect(text).toMatch(/attribution/i);
  });

  it('AC-002 makes the primary the only dispatcher and never assigns dispatch to a researcher', async () => {
    const text = await deliveredSkill();
    expect(text).toMatch(/primary[^.]{0,80}(?:only|sole)[^.]{0,30}dispatcher|only[^.]{0,30}primary[^.]{0,80}dispatch/i);
    expect(text).toMatch(/never[^.]{0,100}researcher|researcher[^.]{0,100}(?:never|must not|cannot)/i);
    expect(text).toMatch(/dispatch/i);
  });

  it('AC-003 defines the 2-5 track limit, 8-12 budget, angle and source scope fields and exact paths', async () => {
    const text = await deliveredSkill();
    expect(text).toMatch(/2-5[^.]{0,40}track|track[^.]{0,40}2-5/i);
    expect(text).toMatch(/8-12/i);
    expect(text).toMatch(/angle/i);
    expect(text).toMatch(/source scope/i);
    expect(text).toContain('.ai-workflow/AGENTS.md');
    expect(text).toContain('MEMORY.md');
  });

  it('AC-004 requires primary sources, exact quotes, partial findings and gaps, deduplication, conflict flags, one follow-up and one verification pass', async () => {
    const text = await deliveredSkill();
    expect(text).toMatch(/primary[- ]source/i);
    expect(text).toMatch(/exact quote/i);
    expect(text).toMatch(/key number/i);
    expect(text).toMatch(/partial[^.]{0,40}finding/i);
    expect(text).toMatch(/gaps?[^.]{0,40}(?:budget|end)|budget[^.]{0,40}end/i);
    expect(text).toMatch(/dedup/i);
    expect(text).toMatch(/conflict/i);
    expect(text).toMatch(/one[^.]{0,30}follow[- ]?up/i);
    expect(text).toMatch(/one[^.]{0,40}verification[^.]{0,20}pass|one[^.]{0,20}fresh[^.]{0,40}verification/i);
  });

  it('AC-005 requires a two-sentence summary, inline citations, facts apart from inference, an Unresolved section, no file write and an exact path plus write-capable role', async () => {
    const text = await deliveredSkill();
    expect(text).toMatch(/two[- ]sentence/i);
    expect(text).toMatch(/inline[^.]{0,30}citation/i);
    expect(text).toMatch(/facts?[^.]{0,50}(?:from|apart from|separated from)[^.]{0,40}inference/i);
    expect(text).toMatch(/Unresolved/i);
    expect(text).toMatch(/no[^.]{0,20}file[^.]{0,20}write|writes? no file/i);
    expect(text).toMatch(/exact[^.]{0,50}authorized[^.]{0,20}path/i);
    expect(text).toMatch(/write[- ]capable[^.]{0,20}role/i);
    expect(text).toMatch(/durable artifact/i);
  });

  it('AC-006 states per-host web capabilities, forbids browser automation and requires a bounded support request', async () => {
    const text = await deliveredSkill();
    expect(text).toMatch(/OpenCode[^.]{0,160}webfetch|webfetch[^.]{0,160}OpenCode/i);
    expect(text).toMatch(/Claude(?: Code)?[^.]{0,160}webfetch|webfetch[^.]{0,160}Claude/i);
    expect(text).toMatch(/Codex[^.]{0,160}webfetch|webfetch[^.]{0,160}Codex/i);
    expect(text).toMatch(/websearch/i);
    expect(text).toMatch(/Antigravity[^.]{0,160}search_web|search_web[^.]{0,160}Antigravity/i);
    expect(text).toMatch(/browser automation/i);
    expect(text).toMatch(/never[^.]{0,60}browser|no[^.]{0,20}browser|forbid[^.]{0,40}browser|browser[^.]{0,40}(?:never|forbid|not used)/i);
    expect(text).toMatch(/bounded[^.]{0,40}support request/i);
    expect(text).toMatch(/researcher[^.]{0,60}(?:unavailable|missing)|(?:unavailable|missing)[^.]{0,40}researcher/i);
  });
});
