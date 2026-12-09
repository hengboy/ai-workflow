import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { isAbsolute, join, relative } from 'node:path';
import { promisify } from 'node:util';
import type { NavigationIndex } from '../context/navigation.js';

const execFileAsync = promisify(execFile);
const NAVIGATION_PATH = '.ai-workflow/index/navigation.json';

export interface VerifyCommandOutcome {
  command: string;
  exitCode: number;
  output: string;
}

export interface VerifyChangedResult {
  matched: boolean;
  features: string[];
  tests: string[];
  runs: VerifyCommandOutcome[];
  report: string;
  exitCode: number;
}

export type CommandRunner = (command: string, args: string[], cwd: string) => Promise<{ exitCode: number; output: string }>;

function repositoryPath(project: string, path: string): string {
  const value = isAbsolute(path) ? relative(project, path) : path;
  return value.replaceAll('\\', '/').replace(/^\.\//, '');
}

async function defaultRunner(command: string, args: string[], cwd: string): Promise<{ exitCode: number; output: string }> {
  try {
    const { stdout, stderr } = await execFileAsync(command, args, { cwd, maxBuffer: 10 * 1024 * 1024 });
    return { exitCode: 0, output: `${stdout}${stderr}`.trim() };
  } catch (error) {
    const failure = error as { code?: unknown; stdout?: unknown; stderr?: unknown; message?: unknown };
    const exitCode = typeof failure.code === 'number' && failure.code !== 0 ? failure.code : 1;
    const output = `${typeof failure.stdout === 'string' ? failure.stdout : ''}${typeof failure.stderr === 'string' ? failure.stderr : ''}`.trim()
      || (typeof failure.message === 'string' ? failure.message : String(error));
    return { exitCode, output };
  }
}

/**
 * Read-only verification runner: maps changed paths via `.ai-workflow/index/navigation.json`
 * to owning feature tests, executes each test command sequentially without modifying files,
 * and returns a text report of `command + exit code` with exit code 0 (all pass) or 1.
 */
export async function verifyChanged(
  project: string,
  changedPaths: string[],
  runner: CommandRunner = defaultRunner,
): Promise<VerifyChangedResult> {
  if (changedPaths.length === 0) {
    return {
      matched: false,
      features: [],
      tests: [],
      runs: [],
      report: 'No changed paths supplied.',
      exitCode: 1,
    };
  }

  let index: NavigationIndex;
  try {
    index = JSON.parse(await readFile(join(project, NAVIGATION_PATH), 'utf8')) as NavigationIndex;
  } catch {
    return {
      matched: false,
      features: [],
      tests: [],
      runs: [],
      report: `Navigation index is missing or unreadable: ${join(project, NAVIGATION_PATH)}`,
      exitCode: 1,
    };
  }
  if (!Array.isArray(index.features)) {
    return {
      matched: false,
      features: [],
      tests: [],
      runs: [],
      report: `Navigation index is malformed: ${join(project, NAVIGATION_PATH)}`,
      exitCode: 1,
    };
  }

  const targets = [...new Set(changedPaths.map((path) => repositoryPath(project, path)))].sort();
  const owners = index.features.filter((feature) =>
    feature.entries.some((entry) => targets.includes(entry))
    || feature.tests.some((test) => targets.includes(test))
    || feature.related_files.some((file) => targets.includes(file)));
  const features = [...new Set(owners.map((feature) => feature.id))].sort();
  const tests = [...new Set(owners.flatMap((feature) => feature.tests))].sort();

  if (features.length === 0 || tests.length === 0) {
    return {
      matched: false,
      features: [],
      tests: [],
      runs: [],
      report: `No indexed tests matched: ${targets.join(', ')}`,
      exitCode: 1,
    };
  }

  const runs: VerifyCommandOutcome[] = [];
  for (const testPath of tests) {
    const args = ['exec', 'vitest', 'run', testPath];
    const command = `pnpm ${args.join(' ')}`;
    const outcome = await runner('pnpm', args, project);
    runs.push({ command, exitCode: outcome.exitCode, output: outcome.output });
  }

  const allPassed = runs.every((run) => run.exitCode === 0);
  const reportLines = [
    `Features: ${features.join(', ')}`,
    ...runs.map((run) => `${run.command} => exit ${run.exitCode}`),
  ];

  return {
    matched: true,
    features,
    tests,
    runs,
    report: reportLines.join('\n'),
    exitCode: allPassed ? 0 : 1,
  };
}
