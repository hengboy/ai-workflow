import { describe, expect, it } from 'vitest';
import { execFile } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const ROOT = process.cwd();
const FIXTURES_ROOT = join(ROOT, 'tests/fixtures/worker-review-replay');
const REVIEW_PLAYBOOK_PATH = join(ROOT, 'templates/skills/worker/references/review.md');

interface ReplayExpectation {
  case_id: string;
  commit: string;
  surface_category: string;
  playbook_probe_pattern: string;
  verdict: 'VERIFIED' | 'NOT VERIFIED' | 'INCONCLUSIVE';
  baseline_dual_axis_detected: boolean;
  finding_contains: string[];
  expected_output: string;
}

interface ReplayFinding {
  case_id: string;
  verdict: 'VERIFIED' | 'NOT VERIFIED' | 'INCONCLUSIVE';
  command: string;
  actual_output: string;
  expected_output: string;
}

async function runReplayCase(caseDir: string, expectation: ReplayExpectation): Promise<ReplayFinding> {
  const diffPath = join(caseDir, 'change.diff');
  const reproPath = join(caseDir, 'repro.sh');
  const command = `bash ${reproPath} ${diffPath}`;
  try {
    const { stdout, stderr } = await execFileAsync('bash', [reproPath, diffPath], { cwd: ROOT, timeout: 15_000 });
    return {
      case_id: expectation.case_id,
      verdict: 'VERIFIED',
      command,
      actual_output: `${stdout}${stderr}`.trim(),
      expected_output: expectation.expected_output,
    };
  } catch (error) {
    const failure = error as { stdout?: unknown; stderr?: unknown; message?: unknown };
    const actual = `${typeof failure.stdout === 'string' ? failure.stdout : ''}${typeof failure.stderr === 'string' ? failure.stderr : ''}`.trim()
      || (typeof failure.message === 'string' ? failure.message : String(error));
    return {
      case_id: expectation.case_id,
      verdict: 'NOT VERIFIED',
      command,
      actual_output: actual,
      expected_output: expectation.expected_output,
    };
  }
}

describe('worker review adversarial replay suite (stage C)', () => {
  it('replays at least 10 historical defect fixtures and matches or exceeds the dual-axis baseline detection rate', async () => {
    const playbook = await readFile(REVIEW_PLAYBOOK_PATH, 'utf8');
    expect(playbook).toContain('Machine checklist');
    expect(playbook).toContain('Adversarial pass');
    expect(playbook).toContain('VERIFIED');
    expect(playbook).toContain('NOT VERIFIED');
    expect(playbook).toContain('INCONCLUSIVE');
    expect(playbook).toContain('INCONCLUSIVE never counts as a pass');
    expect(playbook).toContain('Adds no gate, role, review axis, artifact or status value');

    const entries = (await readdir(FIXTURES_ROOT, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();

    expect(entries.length).toBeGreaterThanOrEqual(10);

    let baselineDetected = 0;
    let workerDetected = 0;

    for (const dirName of entries) {
      const caseDir = join(FIXTURES_ROOT, dirName);
      const diff = await readFile(join(caseDir, 'change.diff'), 'utf8');
      const repro = await readFile(join(caseDir, 'repro.sh'), 'utf8');
      const expectation = JSON.parse(await readFile(join(caseDir, 'expect.json'), 'utf8')) as ReplayExpectation;

      expect(diff.trim().length, `${dirName}/change.diff must be non-empty`).toBeGreaterThan(0);
      expect(repro.trim().length, `${dirName}/repro.sh must be non-empty`).toBeGreaterThan(0);
      expect(playbook, `${dirName} surface "${expectation.surface_category}" must be covered by review.md`).toMatch(
        new RegExp(expectation.playbook_probe_pattern, 'i'),
      );

      if (expectation.baseline_dual_axis_detected) baselineDetected += 1;

      const finding = await runReplayCase(caseDir, expectation);
      expect(finding.command).toContain('repro.sh');
      expect(finding.actual_output.length).toBeGreaterThan(0);
      expect(finding.expected_output.length).toBeGreaterThan(0);
      expect(finding.verdict, `${dirName} verdict mismatch`).toBe(expectation.verdict);

      const combinedFinding = `${finding.command}\n${finding.actual_output}\n${finding.expected_output}`;
      for (const expectedFragment of expectation.finding_contains) {
        expect(combinedFinding, `${dirName} finding must include "${expectedFragment}"`).toContain(expectedFragment);
      }

      if (finding.verdict === 'NOT VERIFIED') workerDetected += 1;
    }

    expect(baselineDetected).toBeGreaterThanOrEqual(10);
    expect(workerDetected).toBeGreaterThanOrEqual(baselineDetected);
  });
});
