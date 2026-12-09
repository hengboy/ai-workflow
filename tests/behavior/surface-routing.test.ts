import { describe, expect, it } from 'vitest';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readTasks } from '../../src/workflow/parse.js';
import { renderMarkdown } from '../../src/utils/frontmatter.js';
import { packagePath } from '../../src/utils/schema.js';
import { frozenPlan, temporary, writePlanTriplet } from '../helpers.js';

const exec = promisify(execFile);
const supportedSurfaces = ['backend', 'frontend', 'cross-stack', 'test', 'docs', 'research', 'documentation'];

function taskAttributes(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'task-001-example',
    requirements: ['REQ-001'],
    acceptance_criteria: ['AC-001'],
    depends_on: [],
    read_scope: [
      'MEMORY.md',
      '.ai-workflow/index/navigation.json',
      '.ai-workflow/index/navigation.md',
      'src/input.ts',
    ],
    write_scope: ['src/output.ts'],
    test_commands: ['pnpm test'],
    ...overrides,
  };
}

async function writeTaskFile(plan: string, attributes: Record<string, unknown>): Promise<void> {
  await writePlanTriplet(join(plan, 'tasks'), 'task-001-example.md', '# Task', '# Task', (body) => renderMarkdown(attributes, body));
}

describe('task surface routing', () => {
  it.each(supportedSurfaces)('accepts the supported %s surface', async (surface) => {
    const root = await temporary();
    const plan = await frozenPlan(root);
    await writeTaskFile(plan, taskAttributes({ surface }));

    const tasks = await readTasks(plan);

    expect(tasks[0]?.surface).toBe(surface);
  });

  it('accepts a task without feature, locator_read_order, or new_module_directories', async () => {
    const root = await temporary();
    const plan = await frozenPlan(root);
    await writeTaskFile(plan, {
      id: 'task-001-example',
      requirements: ['REQ-001'],
      acceptance_criteria: ['AC-001'],
      depends_on: [],
      surface: 'backend',
      read_scope: [
        'MEMORY.md',
        '.ai-workflow/index/navigation.json',
        '.ai-workflow/index/navigation.md',
        'src/input.ts',
      ],
      write_scope: ['src/output.ts'],
      test_commands: ['pnpm test'],
    });

    const tasks = await readTasks(plan);

    expect(tasks).toHaveLength(1);
    expect(tasks[0]?.surface).toBe('backend');
    expect(tasks[0]?.readScope).toEqual([
      'MEMORY.md',
      '.ai-workflow/index/navigation.json',
      '.ai-workflow/index/navigation.md',
      'src/input.ts',
    ]);
    expect(tasks[0]?.writeScope).toEqual(['src/output.ts']);
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
    ['whitespace-only', '   '],
    ['non-string', null],
  ])('rejects a task with a %s surface before execution', async (_description, surface) => {
    const root = await temporary();
    const plan = await frozenPlan(root);

    await writeTaskFile(plan, taskAttributes({ surface }));
    await expect(readTasks(plan)).rejects.toThrow(/surface/i);
  });

  it('rejects an unknown surface with a diagnostic naming surface and allowed values', async () => {
    const root = await temporary();
    const plan = await frozenPlan(root);
    await writeTaskFile(plan, taskAttributes({ surface: 'mobile-ios' }));

    let message = '';
    try {
      await readTasks(plan);
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }

    expect(message).toMatch(/surface/i);
    expect(message).toMatch(/allowed surfaces/i);
    for (const allowed of ['backend', 'frontend', 'cross-stack', 'research', 'documentation']) {
      expect(message).toContain(allowed);
    }
  });

  it('fails plan validate before execution when a task surface is invalid', async () => {
    const root = await temporary();
    const plan = await frozenPlan(root);
    await writeTaskFile(plan, taskAttributes({ surface: 'mobile-ios' }));

    await expect(exec('pnpm', ['exec', 'tsx', 'src/cli.ts', 'plan', 'validate', '--plan', plan])).rejects.toThrow(/allowed surfaces/i);
  });

  it('validates a plan whose task surface is supported', async () => {
    const root = await temporary();
    const plan = await frozenPlan(root);
    await writeTaskFile(plan, taskAttributes({ surface: 'backend' }));

    const { stdout } = await exec('pnpm', ['exec', 'tsx', 'src/cli.ts', 'plan', 'validate', '--plan', plan]);

    expect(stdout).toContain('"valid": true');
  });

  it('does not expose the removed role in schemas or generated declarations', async () => {
    for (const directory of [packagePath('schemas'), packagePath('src', 'generated')]) {
      for (const entry of await readdir(directory)) {
        const path = join(directory, entry);
        const text = await readFile(path, 'utf8');
        expect(text, path).not.toMatch(/task[- _]?worker/i);
      }
    }
  });

  it('rejects a task with a project-root read scope', async () => {
    const root = await temporary();
    const plan = await frozenPlan(root);
    await writeTaskFile(plan, taskAttributes({ surface: 'backend', read_scope: ['.'] }));

    await expect(readTasks(plan)).rejects.toThrow(/Invalid task scope/i);
  });
});
