import { isAbsolute, resolve } from 'node:path';
import { exists } from '../utils/fs.js';

export type ReviewAxis = 'spec' | 'standards';
export type ReviewMode = 'initial' | 'recheck';
export type ReviewPurpose = 'delivery' | 'repository-local-finalization';

/** Inputs for one review packet; every value is supplied by the caller, never inferred. */
export interface ReviewPacketRequest {
  axis: ReviewAxis;
  mode: ReviewMode;
  purpose: ReviewPurpose;
  repository: string;
  contract: string;
  base: string;
  head: string;
  previousHead?: string;
  requirements?: string[];
  requirementScope?: string[];
  rawDiff?: string;
  repairDiff?: string;
  repairScope?: string[];
  sourceBlobs?: string[];
  committedTests?: string[];
  changedPaths?: string[];
  testReports?: string[];
  memory?: string;
  noteStandards?: string[];
  originalFindings?: string[];
  evidenceDir?: string;
}

export interface ReviewPacketResult { packet: string }

const PACKET_TEMPLATES: Record<string, readonly string[]> = {
  'Spec initial': [
    'role: spec-review',
    'mode: initial',
    'purpose: <delivery or repository-local finalization>',
    'repository: <absolute repository path>',
    'contract: <absolute project contract path>',
    'requirements: <absolute frozen requirement paths and version anchors>',
    'requirement_scope: <all assigned requirement and AC references>',
    'base_commit: <verified full delivery-base SHA>',
    'head_commit: <verified full checked-head SHA>',
    'raw_diff: <absolute complete delivery-diff path>',
    'source_blobs: <absolute immutable source-context paths at the named commits>',
    'committed_tests: <absolute immutable test-source paths>',
    'instruction: Independently map every assigned AC to code and test source. Continue after a blocker and report all concrete gaps and unreviewed coverage. Return the exact range, AC evidence, verdict, findings and precise missing material. Runtime success is outside this static verdict.',
  ],
  'Standards initial': [
    'role: standards-review',
    'mode: initial',
    'purpose: <delivery or repository-local finalization>',
    'repository: <absolute repository path>',
    'contract: <absolute project contract path>',
    'memory: <absolute MEMORY path and version anchor>',
    'note_standards: <absolute applicable note-governance paths and version anchors>',
    'base_commit: <verified full delivery-base SHA>',
    'head_commit: <verified full checked-head SHA>',
    'changed_paths: <exact authorized changed paths including rename endpoints>',
    'raw_diff: <absolute complete delivery-diff path>',
    'source_blobs: <absolute immutable source-context paths at the named commits>',
    'test_reports: <absolute relevant reports with commands, exit codes and checked version>',
    'instruction: Complete every applicable standards and code-review dimension, continuing after a blocker. Report supported reachable triggers, observable impact, cited expected behavior, all concrete findings and unreviewed coverage. A passing test report is evidence to examine, never a requested verdict.',
  ],
  'Spec recheck': [
    'role: spec-review',
    'mode: recheck',
    'purpose: <delivery or repository-local finalization>',
    'repository: <absolute repository path>',
    'contract: <absolute project contract path>',
    'requirements: <absolute frozen requirement paths and unchanged version anchors>',
    'requirement_scope: <affected requirement and AC references>',
    'base_commit: <verified full original delivery-base SHA>',
    'previous_head: <verified full immediately preceding reviewed-head SHA>',
    'head_commit: <verified full checked repair-head SHA>',
    'raw_diff: <absolute complete base-to-head delivery-diff path>',
    'repair_diff: <absolute previous-head-to-head repair-diff path>',
    'repair_scope: <exact repaired paths, symbols and affected caller paths>',
    'source_blobs: <absolute necessary source paths at base, previous head and head>',
    'committed_tests: <absolute immutable test-source paths>',
    'instruction: Independently evaluate each affected AC and reachable repair effects. Return AC-to-code evidence and satisfied, gap or material-missing outcomes. Compare any gap with the previous head and report present-at-previous-head, repair-introduced or unknown with evidence. Report incidentally discovered real gaps and their scope relationship without starting a new full review.',
  ],
  'Standards recheck': [
    'role: standards-review',
    'mode: recheck',
    'purpose: <delivery or repository-local finalization>',
    'repository: <absolute repository path>',
    'contract: <absolute project contract path>',
    'memory: <absolute MEMORY path and applicable version anchor>',
    'note_standards: <absolute affected note-governance paths and version anchors>',
    'base_commit: <verified full original delivery-base SHA>',
    'previous_head: <verified full immediately preceding reviewed-head SHA>',
    'head_commit: <verified full checked repair-head SHA>',
    'original_findings: <finding labels, factual triggers, cited standards and raw evidence references>',
    'raw_diff: <absolute complete base-to-head delivery-diff path>',
    'repair_diff: <absolute previous-head-to-head repair-diff path>',
    'repair_scope: <exact repaired paths, symbols and affected caller paths>',
    'source_blobs: <absolute necessary source paths at base, previous head and head>',
    'test_reports: <absolute fresh reports with commands, exit codes and checked version>',
    'instruction: Verify each assigned finding and repair impact using current evidence, never a claimed fix. Return closed, unresolved or material-missing dispositions. Classify new observations as present-at-previous-head, repair-introduced or unknown with concrete supported triggers. Report incidentally discovered real defects without starting a new full review.',
  ],
};

function headingFor(axis: ReviewAxis, mode: ReviewMode): string {
  if (axis === 'spec') return mode === 'initial' ? 'Spec initial' : 'Spec recheck';
  return mode === 'initial' ? 'Standards initial' : 'Standards recheck';
}

/** Return the built-in packet lines for the requested axis and mode. */
function readTemplate(heading: string): readonly string[] {
  const lines = PACKET_TEMPLATES[heading];
  if (lines === undefined) throw new Error(`Review template is missing the ${heading} packet`);
  return lines;
}

function assertChoice(value: string, allowed: readonly string[], label: string): void {
  if (!allowed.includes(value)) throw new Error(`Invalid review ${label}: ${value}. Use ${allowed.join(' or ')}.`);
}

function requireText(value: string | undefined, label: string): string {
  if (value === undefined || value.length === 0) throw new Error(`Missing required field: ${label}`);
  return value;
}

function requireList(value: string[] | undefined, label: string): string[] {
  if (value === undefined || value.length === 0) throw new Error(`Missing required field: ${label}`);
  return value;
}

function requireSha(value: string, label: string): string {
  if (!/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(value)) {
    throw new Error(`Invalid ${label} SHA: expected a full lowercase 40- or 64-character hexadecimal commit id, received "${value}"`);
  }
  return value;
}

function forbid(values: Array<[string, unknown]>, context: string): void {
  for (const [label, value] of values) {
    if (value !== undefined) throw new Error(`Option --${label} is not allowed for ${context}`);
  }
}

async function evidencePath(path: string, label: string, evidenceDir: string | undefined): Promise<string> {
  let absolute: string;
  if (isAbsolute(path)) absolute = path;
  else if (evidenceDir === undefined) throw new Error(`Relative evidence path requires --evidence-dir: ${path}`);
  else absolute = resolve(evidenceDir, path);
  if (!(await exists(absolute))) throw new Error(`Evidence file not found for ${label}: ${absolute}`);
  return absolute;
}

async function evidencePaths(paths: string[], label: string, evidenceDir: string | undefined): Promise<string[]> {
  return Promise.all(paths.map((path) => evidencePath(path, label, evidenceDir)));
}

/** Validate the supplied fields and resolve every evidence path to an existing absolute path. */
async function prepare(request: ReviewPacketRequest): Promise<Record<string, string | undefined>> {
  assertChoice(request.axis, ['spec', 'standards'], 'axis');
  assertChoice(request.mode, ['initial', 'recheck'], 'mode');
  assertChoice(request.purpose, ['delivery', 'repository-local-finalization'], 'purpose');

  const axis = request.axis;
  const mode = request.mode;
  const purpose = requireText(request.purpose, 'purpose');
  const repository = requireText(request.repository, 'repository');
  const contract = requireText(request.contract, 'contract');
  const base = requireSha(requireText(request.base, 'base'), 'base');
  const head = requireSha(requireText(request.head, 'head'), 'head');

  if (axis === 'spec') {
    forbid([
      ['memory', request.memory],
      ['note-standards', request.noteStandards],
      ['test-reports', request.testReports],
      ['original-findings', request.originalFindings],
      ['changed-paths', request.changedPaths],
    ], 'the spec axis');
  } else {
    forbid([
      ['requirements', request.requirements],
      ['requirement-scope', request.requirementScope],
      ['committed-tests', request.committedTests],
    ], 'the standards axis');
  }
  if (mode === 'initial') {
    forbid([
      ['previous-head', request.previousHead],
      ['repair-diff', request.repairDiff],
      ['repair-scope', request.repairScope],
      ['original-findings', request.originalFindings],
    ], 'the initial mode');
  }

  if (!isAbsolute(repository)) throw new Error(`Repository path must be absolute: ${repository}`);
  if (!isAbsolute(contract)) throw new Error(`Contract path must be absolute: ${contract}`);

  const values: Record<string, string | undefined> = {
    purpose,
    repository,
    contract,
    base_commit: base,
    head_commit: head,
  };

  if (axis === 'spec') {
    const requirements = requireList(request.requirements, 'requirements');
    const requirementScope = requireList(request.requirementScope, 'requirement_scope');
    const rawDiff = requireText(request.rawDiff, 'raw_diff');
    const sourceBlobs = requireList(request.sourceBlobs, 'source_blobs');
    const committedTests = requireList(request.committedTests, 'committed_tests');
    values.requirements = (await evidencePaths(requirements, 'requirements', request.evidenceDir)).join(', ');
    values.requirement_scope = requirementScope.join(', ');
    values.raw_diff = await evidencePath(rawDiff, 'raw_diff', request.evidenceDir);
    values.source_blobs = (await evidencePaths(sourceBlobs, 'source_blobs', request.evidenceDir)).join(', ');
    values.committed_tests = (await evidencePaths(committedTests, 'committed_tests', request.evidenceDir)).join(', ');
  } else {
    const memory = requireText(request.memory, 'memory');
    const noteStandards = requireList(request.noteStandards, 'note_standards');
    const changedPaths = requireList(request.changedPaths, 'changed_paths');
    const rawDiff = requireText(request.rawDiff, 'raw_diff');
    const sourceBlobs = requireList(request.sourceBlobs, 'source_blobs');
    const testReports = requireList(request.testReports, 'test_reports');
    values.memory = await evidencePath(memory, 'memory', request.evidenceDir);
    values.note_standards = (await evidencePaths(noteStandards, 'note_standards', request.evidenceDir)).join(', ');
    values.changed_paths = changedPaths.join(', ');
    values.raw_diff = await evidencePath(rawDiff, 'raw_diff', request.evidenceDir);
    values.source_blobs = (await evidencePaths(sourceBlobs, 'source_blobs', request.evidenceDir)).join(', ');
    values.test_reports = (await evidencePaths(testReports, 'test_reports', request.evidenceDir)).join(', ');
  }

  if (mode === 'recheck') {
    const previousHead = requireSha(requireText(request.previousHead, 'previous_head'), 'previous head');
    const repairDiff = requireText(request.repairDiff, 'repair_diff');
    const repairScope = requireList(request.repairScope, 'repair_scope');
    values.previous_head = previousHead;
    values.repair_diff = await evidencePath(repairDiff, 'repair_diff', request.evidenceDir);
    values.repair_scope = repairScope.join(', ');
    if (axis === 'standards') {
      const originalFindings = requireList(request.originalFindings, 'original_findings');
      values.original_findings = originalFindings.join('; ');
    }
  }

  return values;
}

/** Render one review packet from the supplied fields without deciding any review outcome. */
export async function renderReviewPacket(request: ReviewPacketRequest): Promise<ReviewPacketResult> {
  const values = await prepare(request);
  const lines = readTemplate(headingFor(request.axis, request.mode));
  const packet = lines.map((line) => {
    const match = /^([a-z_]+): (<.*>)$/.exec(line);
    if (match === null) return line;
    const name = match[1];
    const value = name === undefined ? undefined : values[name];
    if (name === undefined || value === undefined) throw new Error(`Missing required field: ${name ?? line}`);
    return `${name}: ${value}`;
  }).join('\n');
  return { packet };
}
