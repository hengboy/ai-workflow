import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseMarkdown } from '../utils/frontmatter.js';
import { computePlanMetrics } from './metrics.js';
import { readExecutionOrder } from './order.js';
import { readPlan, readTasks } from './parse.js';
import type { PlanDocument, TaskDocument, TaskPhase } from './types.js';

/** Task surfaces that make a phase carry implementation work rather than verification. */
const implementationSurfaces = new Set(['backend', 'frontend', 'cross-stack']);

/**
 * Graph-validation failures that advisory lint tolerates: a frozen plan can still be linted
 * read-only when its dependency graph is incomplete or cyclic.
 */
function isDependencyGraphError(error: unknown): boolean {
  return error instanceof Error && /^(Unknown task dependency|Task dependency cycle):/.test(error.message);
}

/** Read task frontmatter without dependency-graph validation, used only after that validation fails. */
async function readLintTasks(directory: string): Promise<TaskDocument[]> {
  const taskDir = join(directory, 'tasks');
  const names = await readdir(taskDir).catch(() => [] as string[]);
  const tasks: TaskDocument[] = [];
  for (const name of names.filter((item) => item.endsWith('.md') && !item.endsWith('.zh.md')).sort()) {
    const path = join(taskDir, name);
    const attributes = parseMarkdown(await readFile(path, 'utf8')).attributes;
    const text = (value: unknown): string => (typeof value === 'string' ? value : '');
    const list = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []);
    tasks.push({
      id: text(attributes.id),
      requirements: list(attributes.requirements),
      acceptanceCriteria: list(attributes.acceptance_criteria),
      dependsOn: list(attributes.depends_on),
      surface: text(attributes.surface),
      readScope: list(attributes.read_scope),
      writeScope: list(attributes.write_scope),
      testCommands: list(attributes.test_commands),
      path,
    });
  }
  return tasks;
}

/** Task documents for advisory lint, degrading leniently only for an unknown or cyclic dependency. */
async function readLintableTasks(directory: string): Promise<TaskDocument[]> {
  try {
    return await readTasks(directory);
  } catch (error) {
    if (!isDependencyGraphError(error)) throw error;
    return readLintTasks(directory);
  }
}

export interface PlanLintWarning {
  code: string;
  path: string;
  message: string;
}

export interface PlanLintResult {
  valid: true;
  plan_id: string;
  warnings: PlanLintWarning[];
}

/** A level-two Markdown section body, ending at the next level-two heading. */
function sectionBody(body: string, title: string): string | undefined {
  const heading = new RegExp(`^##\\s+${title}\\s*$`, 'm').exec(body);
  if (!heading) return undefined;
  const rest = body.slice((heading.index ?? 0) + heading[0].length);
  const next = /^##\s+/m.exec(rest);
  return next ? rest.slice(0, next.index) : rest;
}

/** Rows of the first Markdown table in a section, with the delimiter row removed. */
function tableRows(section: string | undefined): string[][] {
  if (section === undefined) return [];
  return section
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('|') && line.endsWith('|'))
    .map((line) => line.slice(1, -1).split('|').map((cell) => cell.trim()))
    .filter((cells) => !cells.every((cell) => /^:?-{3,}:?$/.test(cell)));
}

/** Acceptance criteria headings and their bounded bodies. */
function acceptanceCriteriaBodies(body: string): { id: string; content: string }[] {
  const matches = [...body.matchAll(/^###?\s*(AC-\d+)\b[^\n]*$/gm)];
  return matches.map((match, index) => {
    const start = (match.index ?? 0) + match[0].length;
    const end = index + 1 < matches.length ? matches[index + 1]?.index ?? body.length : body.length;
    return { id: match[1] ?? '', content: body.slice(start, end) };
  });
}

function hasScenario(content: string): boolean {
  return /\bGiven\b/.test(content) && /\bWhen\b/.test(content) && /\bThen\b/.test(content);
}

function writeScopeTooWide(scope: string[]): boolean {
  if (scope.length > 5) return true;
  return scope.some((path) => scope.some((other) => other !== path && other.startsWith(`${path}/`)));
}

/**
 * Depth per key derived from declared dependencies: a key's depth is one more than the deepest
 * dependency, with dependencies that are not themselves keys ignored. A cycle has no consistent
 * depth, so the result is undefined and callers omit depth-dependent output instead of throwing.
 */
function dependencyDepths<K>(keys: readonly K[], dependenciesOf: (key: K) => readonly K[]): Map<K, number> | undefined {
  const known = new Set(keys);
  const depths = new Map<K, number>();
  const visiting = new Set<K>();
  const depthOf = (key: K): number | undefined => {
    const depth = depths.get(key);
    if (depth !== undefined) return depth;
    if (visiting.has(key)) return undefined;
    visiting.add(key);
    let deepest = 0;
    for (const dependency of dependenciesOf(key)) {
      if (!known.has(dependency)) continue;
      const dependencyDepth = depthOf(dependency);
      if (dependencyDepth === undefined) return undefined;
      deepest = Math.max(deepest, dependencyDepth + 1);
    }
    visiting.delete(key);
    depths.set(key, deepest);
    return deepest;
  };
  for (const key of keys) if (depthOf(key) === undefined) return undefined;
  return depths;
}

/**
 * Topological depth groups derived from `depends_on`, with unknown dependency IDs ignored.
 * A dependency cycle has no grouping, so the caller omits schedule warnings instead of throwing.
 */
function dependencyPhases(tasks: TaskDocument[]): TaskPhase[] | undefined {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const depths = dependencyDepths(
    tasks.map((task) => task.id),
    (id) => byId.get(id)?.dependsOn ?? [],
  );
  if (depths === undefined) return undefined;
  const groups = new Map<number, string[]>();
  for (const task of tasks) {
    const depth = depths.get(task.id);
    if (depth === undefined) return undefined;
    const group = groups.get(depth) ?? [];
    group.push(task.id);
    groups.set(depth, group);
  }
  return [...groups.keys()].sort((left, right) => left - right).map((depth) => ({ parallel: groups.get(depth) ?? [] }));
}

/** The frozen execution order when it is valid, otherwise a read-only `depends_on` depth grouping. */
async function lintPhases(directory: string, planId: string, tasks: TaskDocument[]): Promise<TaskPhase[] | undefined> {
  try {
    return (await readExecutionOrder(directory, planId, tasks)).phases;
  } catch {
    return dependencyPhases(tasks);
  }
}

/** 1-based numbers of phases that run parallel implementation without later cross-task verification. */
function uncoveredParallelPhases(tasks: TaskDocument[], phases: TaskPhase[]): number[] {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const uncovered: number[] = [];
  phases.forEach((phase, index) => {
    const implementation = new Set(phase.parallel.filter((id) => implementationSurfaces.has(byId.get(id)?.surface ?? '')));
    if (implementation.size < 2) return;
    const covered = phases.slice(index + 1).some((later) =>
      later.parallel.some((id) => {
        const candidate = byId.get(id);
        return candidate?.surface === 'test'
          && candidate.dependsOn.filter((dependency) => implementation.has(dependency)).length >= 2;
      }),
    );
    if (!covered) uncovered.push(index + 1);
  });
  return uncovered;
}

/** One `### Step N` entry of the plan's implementation sequence with its readable write scope. */
interface PlanStepScope {
  number: number;
  label: string;
  /** 1-based step numbers on the `Dependencies` line; unknown numbers stay unresolved. */
  dependencies: number[];
  /** Exact write paths, or undefined when the step declares no readable write scope. */
  writePaths: string[] | undefined;
}

/** Backticked exact paths in declaration order, without duplicates. */
function backtickedPaths(text: string): string[] {
  const paths = [...text.matchAll(/`([^`\n]+)`/g)]
    .map((match) => (match[1] ?? '').trim())
    .filter((path) => path.length > 0);
  return [...new Set(paths)];
}

/** Bullet entries of the first `#### Step N write paths` list in a step section. */
function referencedWritePaths(chunk: string): string[] {
  const heading = /^####\s+Step\s+\d+\s+write paths\s*$/m.exec(chunk);
  if (!heading) return [];
  const rest = chunk.slice((heading.index ?? 0) + heading[0].length);
  const next = /^#{1,4}\s/m.exec(rest);
  const list = next ? rest.slice(0, next.index) : rest;
  return backtickedPaths(list);
}

/**
 * Step numbers declared on a `Dependencies` line. The optional `Step`/`Steps` prefix is not
 * required, numbers may be comma- or whitespace-separated, and an inclusive range such as `1-3`
 * contributes every number it spans. `none` carries no digits and stays dependency-free.
 */
function dependencyNumbers(line: string): number[] {
  const numbers: number[] = [];
  for (const match of line.matchAll(/(\d+)(?:\s*[-–]\s*(\d+))?/g)) {
    const first = Number(match[1]);
    const last = match[2] === undefined ? first : Number(match[2]);
    for (let value = first; value <= last; value += 1) numbers.push(value);
  }
  return numbers;
}

/**
 * Steps declared in the plan's implementation sequence. A step with no readable write scope keeps
 * `writePaths` undefined so both write-scope warnings skip that dimension instead of guessing.
 */
function planStepScopes(body: string): PlanStepScope[] {
  const sequence = sectionBody(body, 'Implementation sequence');
  if (sequence === undefined) return [];
  const headings = [...sequence.matchAll(/^###\s+Step\s+(\d+)\s*:\s*(.+)$/gm)];
  return headings.map((heading, index) => {
    const start = (heading.index ?? 0) + heading[0].length;
    const end = index + 1 < headings.length ? headings[index + 1]?.index ?? sequence.length : sequence.length;
    const chunk = sequence.slice(start, end);
    const declaration = /^-\s*Write scope\s*:\s*(.*)$/m.exec(chunk)?.[1] ?? '';
    const inline = backtickedPaths(declaration);
    const writePaths = inline.length > 0 ? inline : referencedWritePaths(chunk);
    const dependencies = dependencyNumbers(/^-\s*Dependencies\s*:\s*(.*)$/m.exec(chunk)?.[1] ?? '');
    return {
      number: Number(heading[1]),
      label: (heading[2] ?? '').trim(),
      dependencies,
      writePaths: writePaths.length > 0 ? writePaths : undefined,
    };
  });
}

/**
 * Dependency depth per step number, with unknown numbers ignored. A cycle has no grouping, so the
 * caller omits the parallel-step warning instead of throwing.
 */
function stepDepths(steps: PlanStepScope[]): Map<number, number> | undefined {
  const byNumber = new Map(steps.map((step) => [step.number, step]));
  return dependencyDepths(
    steps.map((step) => step.number),
    (number) => byNumber.get(number)?.dependencies ?? [],
  );
}

/**
 * Advisory write-path warnings: one per exact path declared by more than one step, and one per
 * same-level step pair whose disjoint write scopes still make the plan impossible to implement in
 * a single pass. A pair sharing a write path is reported only as a shared path.
 */
function writePathWarnings(steps: PlanStepScope[], planPath: string): PlanLintWarning[] {
  const warnings: PlanLintWarning[] = [];
  const owners = new Map<string, PlanStepScope[]>();
  for (const step of steps) {
    for (const path of step.writePaths ?? []) {
      const list = owners.get(path) ?? [];
      list.push(step);
      owners.set(path, list);
    }
  }
  for (const [path, owning] of owners) {
    if (owning.length < 2) continue;
    warnings.push({
      code: 'plan-shared-write-path',
      path: planPath,
      message: `${path} is a write path of ${owning.map((step) => `"${step.label}"`).join(', ')}; one step must own it`,
    });
  }

  const depths = stepDepths(steps);
  if (depths === undefined) return warnings;
  for (let outer = 0; outer < steps.length; outer += 1) {
    for (let inner = outer + 1; inner < steps.length; inner += 1) {
      const left = steps[outer] as PlanStepScope;
      const right = steps[inner] as PlanStepScope;
      if (left.writePaths === undefined || right.writePaths === undefined) continue;
      if (left.writePaths.some((path) => right.writePaths?.includes(path))) continue;
      if (depths.get(left.number) !== depths.get(right.number)) continue;
      warnings.push({
        code: 'plan-unsplit-parallel-steps',
        path: planPath,
        message: `steps "${left.label}" and "${right.label}" share dependency level ${depths.get(left.number)} with disjoint write scopes; the plan cannot be implemented in a single pass`,
      });
    }
  }
  return warnings;
}

/**
 * Lint a frozen plan and its optional tasks, returning stable advisory warnings about
 * requirement and acceptance form. The result never authorizes a workflow phase and the
 * function writes no file.
 */
export async function lintPlan(directory: string): Promise<PlanLintResult> {
  let document: PlanDocument;
  let tasks: TaskDocument[];
  let specSource: string;
  let planSource: string;
  try {
    document = await readPlan(directory);
    tasks = await readLintableTasks(directory);
    [specSource, planSource] = await Promise.all([
      readFile(join(directory, 'spec.md'), 'utf8'),
      readFile(join(directory, 'plan.md'), 'utf8'),
    ]);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Invalid frozen plan at ${directory}: ${message}`);
  }

  const specPath = resolve(join(directory, 'spec.md'));
  const planPath = resolve(join(directory, 'plan.md'));
  const specBody = parseMarkdown(specSource).body;
  const planBody = parseMarkdown(planSource).body;
  const warnings: PlanLintWarning[] = [];

  const framingSection = sectionBody(specBody, 'Problem framing');
  const requiredFramingLabels = ['Stated request', 'Underlying outcome', 'Request classification', 'Premise challenge'] as const;
  const missingFramingLabels = framingSection === undefined
    ? [...requiredFramingLabels]
    : requiredFramingLabels.filter((label) => !new RegExp(`(?:^|\\n)\\s*(?:[-*]\\s+)?(?:\\*\\*)?${label}(?:\\*\\*)?\\s*:`, 'i').test(framingSection));
  if (framingSection === undefined || missingFramingLabels.length > 0) {
    warnings.push({
      code: 'plan-framing-undeclared',
      path: specPath,
      message: framingSection === undefined
        ? 'spec.md is missing the ## Problem framing section'
        : `spec.md ## Problem framing is missing required labels: ${missingFramingLabels.join(', ')}`,
    });
  }

  const alternativesSection = sectionBody(planBody, 'Problem framing and alternatives');
  const hasNoMaterialAlternative = alternativesSection !== undefined && alternativesSection.includes('No material alternative');
  const alternativesMatch = alternativesSection === undefined
    ? null
    : /(?:^|\n)\s*(?:[-*]\s+)?(?:\*\*)?Materially different alternatives considered(?:\*\*)?\s*:([^\n]*)([\s\S]*)/i.exec(alternativesSection);
  const hasMaterialAlternatives = (() => {
    if (!alternativesMatch) return false;
    const inlineValue = (alternativesMatch[1] ?? '').trim();
    if (inlineValue.length > 0) return true;
    const restLines = (alternativesMatch[2] ?? '').split('\n');
    for (const line of restLines) {
      const trimmed = line.trim();
      if (trimmed.length === 0) continue;
      if (/^#{1,6}\s+/.test(trimmed)) break;
      if (/^[-*]\s+(?:\*\*)?[A-Za-z][^:]*:/.test(trimmed) && !/^\s{2,}[-*]\s+/.test(line)) break;
      return true;
    }
    return false;
  })();
  if (!hasNoMaterialAlternative && !hasMaterialAlternatives) {
    warnings.push({
      code: 'plan-alternatives-undeclared',
      path: planPath,
      message: 'plan.md ## Problem framing and alternatives must provide non-empty "Materially different alternatives considered" content or state "No material alternative"',
    });
  }

  const coverage = tableRows(sectionBody(planBody, 'Requirement coverage'))
    .filter((cells) => /^REQ-\d+$/.test(cells[0] ?? ''))
    .map((cells) => ({ requirement: cells[0] ?? '', acceptance: (cells[1] ?? '').match(/AC-\d+/g) ?? [] }));
  for (const requirement of document.requirements) {
    if (!coverage.some((row) => row.requirement === requirement && row.acceptance.length > 0)) {
      warnings.push({
        code: 'requirement-without-acceptance-criterion',
        path: specPath,
        message: `${requirement} has no acceptance criterion in the requirement coverage table`,
      });
    }
  }

  for (const criterion of acceptanceCriteriaBodies(specBody)) {
    if (!hasScenario(criterion.content)) {
      warnings.push({
        code: 'acceptance-criterion-missing-given-when-then',
        path: specPath,
        message: `${criterion.id} does not state a Given/When/Then scenario`,
      });
    }
  }

  const nonGoals = sectionBody(specBody, 'Non-goals');
  if (nonGoals === undefined || nonGoals.trim().length === 0) {
    warnings.push({ code: 'missing-non-goals', path: specPath, message: 'spec.md has no non-goals content' });
  }

  if (!/^\s*[-*]\s+Boundary\b/m.test(specBody)) {
    warnings.push({ code: 'missing-boundary', path: specPath, message: 'spec.md states no boundary condition' });
  }
  if (!/^\s*[-*]\s+Counterexample\b/m.test(specBody)) {
    warnings.push({ code: 'missing-counterexample', path: specPath, message: 'spec.md states no counterexample' });
  }

  const verification = tableRows(sectionBody(specBody, 'Verification layers and RED criteria'))
    .flatMap((cells) => (cells[0] ?? '').match(/REQ-\d+/g) ?? []);
  for (const requirement of document.requirements) {
    if (!verification.includes(requirement)) {
      warnings.push({
        code: 'missing-verification-layer',
        path: specPath,
        message: `${requirement} has no row in the verification layers table`,
      });
    }
  }

  for (const task of tasks) {
    if (task.testCommands.length === 0) {
      warnings.push({ code: 'task-missing-test-command', path: task.path, message: `${task.id} declares no test command` });
    }
    if (writeScopeTooWide(task.writeScope)) {
      warnings.push({ code: 'task-write-scope-too-wide', path: task.path, message: `${task.id} writes to a wide or overlapping scope` });
    }
  }

  if (tasks.length >= 6 && tasks.every((task) => task.writeScope.length <= 1)) {
    warnings.push({
      code: 'task-over-split',
      path: planPath,
      message: `${tasks.length} tasks each touch at most one write path; the split looks finer than the work requires`,
    });
  }

  if (tasks.length > 0) {
    const phases = await lintPhases(directory, document.planId, tasks);
    if (phases !== undefined) {
      const metrics = computePlanMetrics(tasks, phases);
      if (tasks.length >= 3 && metrics.parallel_width === 1 && metrics.critical_path_ratio >= 0.8) {
        warnings.push({
          code: 'plan-schedule-serial',
          path: planPath,
          message: `${tasks.length} tasks run one at a time across ${metrics.phase_count} phases; the schedule leaves no parallel slack`,
        });
      }
      const uncovered = uncoveredParallelPhases(tasks, phases);
      if (uncovered.length > 0) {
        warnings.push({
          code: 'parallel-tasks-without-integration-verify',
          path: planPath,
          message: `parallel implementation phases ${uncovered.join(', ')} lack a later test task depending on at least two of their implementation tasks`,
        });
      }
    }
  }

  warnings.push(...writePathWarnings(planStepScopes(planBody), planPath));

  warnings.sort((left, right) => left.path.localeCompare(right.path) || left.code.localeCompare(right.code));
  return { valid: true, plan_id: document.planId, warnings };
}
