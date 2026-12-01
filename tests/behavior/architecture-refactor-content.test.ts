import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import { packagePath } from '../../src/utils/schema.js';

const skillFile = packagePath('templates', 'skills', 'architecture-refactor', 'SKILL.md');

async function deliveredSkill(): Promise<string> {
  return (await readFile(skillFile, 'utf8')).replace(/\s+/g, ' ');
}

describe('architecture-refactor delivered skill boundaries', () => {
  it('AC-001 defines the trigger, invocation, de-entropization outcome and exclusions', async () => {
    const text = await deliveredSkill();
    expect(text).toMatch(/when to use|trigger/i);
    expect(text).toContain('$architecture-refactor');
    expect(text).toMatch(/de-?entrop/i);
    expect(text).toMatch(/new feature/i);
    expect(text).toMatch(/direct (?:fix|change)/i);
    expect(text).toMatch(/one[- ]off review/i);
  });

  it('AC-002 defines the ideal target state, the six inventories, the twelve governance domains and exact-path evidence', async () => {
    const text = await deliveredSkill();
    expect(text).toMatch(/ideal target (?:state|architecture)|target state/i);
    for (const [label, pattern] of [
      ['architecture map', /architecture map/i],
      ['dependency graph', /dependency graph/i],
      ['state ownership map', /state ownership map/i],
      ['duplicate implementation inventory', /duplicate implementation/i],
      ['technology inventory', /technology inventory/i],
      ['standards deviation list', /standards deviation/i],
    ] as const) {
      expect(text, `the survey inventory includes ${label}`).toMatch(pattern);
    }
    expect(text, 'the twelve governance domains are numbered').toMatch(/twelve[^.]{0,40}domain|12[^.]{0,40}domain/i);
    for (const [label, pattern] of [
      ['UI components and the design system', /UI components[^.]{0,40}design system/i],
      ['business logic and domain models', /business logic[^.]{0,40}domain models/i],
      ['API interfaces and data contracts', /API interfaces[^.]{0,40}data contracts/i],
      ['state management and data flow', /state management[^.]{0,40}data flow/i],
      ['data access and caching', /data access[^.]{0,40}cach/i],
      ['configuration and environment variables', /configuration[^.]{0,40}environment variables/i],
      ['error handling and retry', /error handling[^.]{0,40}retr/i],
      ['logging and observability', /logging[^.]{0,40}observability/i],
      ['permissions and authentication', /permissions[^.]{0,40}authentication/i],
      ['naming, directory structure and module boundaries', /naming[^.]{0,80}module boundaries/i],
      ['utility functions and shared infrastructure', /utility functions[^.]{0,40}shared infrastructure/i],
      ['tests, build and the development toolchain', /tests?[^.]{0,60}toolchain/i],
    ] as const) {
      expect(text, `the governance domains include ${label}`).toMatch(pattern);
    }
    expect(text, 'the exact-path evidence rule is present').toMatch(/exact paths?[^.]{0,40}evidence|evidence[^.]{0,40}exact paths?/i);
  });

  it('AC-003 defines candidate fields, total-complexity ranking, the deletion test and every rejected pattern', async () => {
    const text = await deliveredSkill();
    for (const [label, pattern] of [
      ['evidence', /evidence/i],
      ['real callers', /real callers/i],
      ['deletion test result', /deletion test/i],
      ['total complexity change', /total[- ]complexity/i],
      ['blast radius', /blast radius/i],
      ['change class', /change[- ]class/i],
      ['dependencies', /dependenc/i],
    ] as const) {
      expect(text, `a candidate carries ${label}`).toMatch(pattern);
    }
    expect(text).toMatch(/rank/i);
    for (const [label, pattern] of [
      ['unjustified abstraction', /unjustified[^.]{0,30}abstraction/i],
      ['directory move without semantic gain', /mov[^.]{0,60}director/i],
      ['targeted line count', /line count/i],
      ['semantically different concepts', /semantically different/i],
      ['absent-scenario speculation', /speculat[^.]{0,60}absent|absent[^.]{0,30}scenario/i],
      ['unadopted style preference', /unadopted[^.]{0,40}style|style preference/i],
    ] as const) {
      expect(text, `the candidate rejection pattern ${label} is present`).toMatch(pattern);
    }
  });

  it('AC-004 defines behavior baselines, complete caller migration, same-increment deletion, no coexistence and compatibility', async () => {
    const text = await deliveredSkill();
    expect(text).toMatch(/characterization/i);
    expect(text).toMatch(/regression test/i);
    expect(text).toMatch(/every real caller|all real callers/i);
    expect(text).toMatch(/canonical implementation/i);
    expect(text).toMatch(/same increment/i);
    expect(text).toMatch(/delet/i);
    expect(text).toMatch(/never[^.]{0,60}coexist|no[^.]{0,20}coexist|coexist[^.]{0,40}(?:never|not)/i);
    expect(text).toMatch(/compatib/i);
    expect(text).toMatch(/documented contract/i);
  });

  it('AC-005 defines the worktree, one increment per commit through git-operator, class review and the existing-tool guard', async () => {
    const text = await deliveredSkill();
    expect(text).toMatch(/worktree/i);
    expect(text).toMatch(/mandatory|required/i);
    expect(text).toMatch(/one logical increment/i);
    expect(text).toMatch(/per commit/i);
    expect(text).toContain('git-operator');
    expect(text).toMatch(/independent review/i);
    expect(text).toMatch(/change[- ]class/i);
    expect(text).toMatch(/guard/i);
    expect(text).toMatch(/existing[^.]{0,60}(?:type system|lint|test|CI)/i);
    expect(text).toMatch(/recorded decision/i);
    expect(text).toMatch(/new (?:tool|dependency|check command|CI job)/i);
  });

  it('AC-006 defines the three records, their mapping, no competing file and visible pending decisions', async () => {
    const text = await deliveredSkill();
    expect(text).toMatch(/progress record/i);
    expect(text).toMatch(/architecture decision record/i);
    expect(text).toMatch(/optimization task pool/i);
    for (const [label, pattern] of [
      ['plans', /plans?/i],
      ['implementation record', /implementation record|implementation\.yaml/i],
      ['Agent Notes', /Agent Notes/i],
      ['MEMORY.md', /MEMORY\.md/i],
      ['navigation', /navigation/i],
    ] as const) {
      expect(text, `the program records map to ${label}`).toMatch(pattern);
    }
    expect(text).toMatch(/competing[^.]{0,40}authoritative/i);
    expect(text).toMatch(/pending decision/i);
    expect(text).toMatch(/visible/i);
    expect(text).toMatch(/independent candidate/i);
    expect(text).toMatch(/do not block|does not block|never block/i);
  });

  it('AC-007 defines autonomy, the positive-integer budget, default three, stops, report and support request', async () => {
    const text = await deliveredSkill();
    expect(text).toMatch(/never[^.]{0,60}(?:ask[^.]{0,30}continue|continue[^.]{0,30}ask)|shall I continue/i);
    expect(text).toMatch(/positive integer/i);
    expect(text).toMatch(/zero|negative|non-?integer/i);
    expect(text).toMatch(/before[^.]{0,30}survey|pre[- ]survey/i);
    expect(text).toMatch(/default[^.]{0,40}three|three[^.]{0,20}increment/i);
    expect(text).toMatch(/missing scope/i);
    expect(text).toMatch(/exact path/i);
    expect(text).toMatch(/budget/i);
    expect(text).toMatch(/convergence/i);
    expect(text).toMatch(/pending[- ]only/i);
    expect(text).toMatch(/unresolved blocker/i);
    expect(text).toMatch(/handoff/i);
    expect(text).toMatch(/final report/i);
    expect(text).toMatch(/residual entropy/i);
    expect(text).toMatch(/stop reason/i);
    expect(text).toMatch(/bounded support request/i);
    expect(text).toMatch(/missing role|unavailable role/i);
    expect(text).toMatch(/unreadable/i);
  });

  it('AC-008 defines primary-only execution, adoption, class routing, planning confirmation and the unchanged boundary', async () => {
    const text = await deliveredSkill();
    expect(text).toMatch(/primary[^.]{0,40}(?:only|sole)/i);
    expect(text).toMatch(/adopted/i);
    expect(text).toContain('ai-workflow');
    expect(text).toMatch(/change[- ]class/i);
    expect(text).toMatch(/\bDirect\b/i);
    expect(text).toMatch(/\bPlanned\b/i);
    expect(text).toMatch(/planning/i);
    expect(text).toMatch(/confirmation gate|confirm/i);
    expect(text).toMatch(/worktree/i);
    expect(text).toContain('git-operator');
    expect(text).toMatch(/every Git operation[^.]{0,60}git-operator|git-operator[^.]{0,60}(?:every|all)[^.]{0,30}Git/i);
    expect(text).toMatch(/exact scop/i);
    expect(text).toMatch(/no[^.]{0,40}(?:new|additional)[^.]{0,40}role/i);
    expect(text).toMatch(/permission/i);
    expect(text).toMatch(/review axis/i);
    expect(text).toMatch(/command/i);
  });

  it('AC-009 defines the eight acceptance conditions, preservation and the four prohibitions', async () => {
    const text = await deliveredSkill();
    expect(text, 'the eight program acceptance conditions are numbered').toMatch(/eight[^.]{0,40}acceptance|8[^.]{0,40}acceptance/i);
    for (const [label, pattern] of [
      ['one authoritative implementation', /one authoritative implementation/i],
      ['clear responsibility and public interface', /clear responsibility[^.]{0,40}public interface/i],
      ['no unexplained parallel implementation', /parallel implementation/i],
      ['no unapproved circular dependency', /circular dependency/i],
      ['business logic decoupled from UI, storage, framework and external services', /business logic[^.]{0,80}decoupl/i],
      ['new features within clear module boundaries', /clear module boundaries/i],
      ['automated regression checks', /automated[^.]{0,30}regression check/i],
      ['behavior, data compatibility and external contracts preserved', /data compatib/i],
    ] as const) {
      expect(text, `program acceptance: ${label}`).toMatch(pattern);
    }
    expect(text).toMatch(/external service/i);
    expect(text).toMatch(/external contract/i);
    expect(text).toMatch(/preserv/i);
    expect(text).toMatch(/over-?abstraction/i);
    expect(text).toMatch(/valueless[^.]{0,40}directory move/i);
    expect(text).toMatch(/fewer lines[^.]{0,60}readability|readability[^.]{0,60}fewer lines/i);
    expect(text).toMatch(/formal[^.]{0,40}merge/i);
  });
});
